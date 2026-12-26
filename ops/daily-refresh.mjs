// Daily CDSCO refresh, run on this PC by Windows Task Scheduler (GitHub's and Cloudflare's
// servers cannot reach CDSCO). One download, published to Medlev and DawaShield by pushing
// the data to GitHub. No secrets here: git and gh use the logins already on this PC.
// Works only in its own clones under %LOCALAPPDATA%\MedlevRefresh. Never in your folders.
// Any failure to check CDSCO is reported as a failure, never as success.
import { spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, statSync, renameSync } from "node:fs";
import { join } from "node:path";

const HOME = join(process.env.LOCALAPPDATA, "MedlevRefresh");
const LOG = join(HOME, "refresh.log");
// medlev: GitHub publishes it when data is pushed.
// dawashield-recheck: the older repo holds the key that re-checks saved medicines. Data only, never deploys.
// dawashield: the current cream design. Published from this PC with your Firebase login.
const REPOS = [
  { name: "medlev", url: "https://github.com/micneeraj/medlev.git", branch: "main" },
  { name: "dawashield-recheck", url: "https://github.com/micneeraj/dawashield.git", branch: "master" },
  { name: "dawashield", url: "https://github.com/micneeraj/dawashield-voice.git", branch: "master" },
];
const LIVE = {
  project: "dawashield-hybrid-3023",
  url: "https://dawashield-hybrid-3023.web.app",
  siteKey: "6Le8YiEuAAAAABCK7AbXofFXTXtbIkHCilgb9bgv", // public reCAPTCHA site key, it is inside the live app
};
const FILES = ["public/data/nsq.json", "public/data/meta.json", "data/CHANGELOG.md", "data/pipeline_log.json", "data/raw/pdf_urls.json", "src/content/eval-population.json"];

mkdirSync(HOME, { recursive: true });
if (existsSync(LOG) && statSync(LOG).size > 2e6) renameSync(LOG, LOG + ".old");
const log = (s) => { const line = `${new Date().toISOString()} ${s}`; console.log(line); appendFileSync(LOG, line + "\n"); };

// --test-offline: cut the download off from CDSCO, to prove that a failure is reported as a failure.
const OFFLINE_TEST = process.argv.includes("--test-offline");

function run(cmd, args, cwd, timeout = 300_000, extra = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", timeout, windowsHide: true, maxBuffer: 50e6, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...extra } });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed: ${r.error?.message ?? (r.stderr || r.stdout || "").slice(-400)}`);
  return r.stdout;
}

/** npm and firebase are .cmd files on Windows, so they need a shell. Commands are fixed strings. */
function sh(command, cwd, env = {}) {
  const r = spawnSync(command, { cwd, encoding: "utf8", shell: true, timeout: 15 * 60_000, windowsHide: true, maxBuffer: 50e6, env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error(`${command} failed: ${r.error?.message ?? (r.stderr || r.stdout || "").slice(-400)}`);
}

function checkout(repo) {
  const dir = join(HOME, repo.name);
  if (!existsSync(join(dir, ".git"))) run("git", ["clone", "-q", repo.url, dir]);
  run("git", ["fetch", "-q", "origin", repo.branch], dir);
  run("git", ["checkout", "-q", "-B", repo.branch, `origin/${repo.branch}`, "--force"], dir);
  run("git", ["config", "user.name", "Neeraj Kumar"], dir);
  run("git", ["config", "user.email", "78942036+micneeraj@users.noreply.github.com"], dir);
  return dir;
}

function publish(dir, repo, message) {
  run("git", ["add", ...FILES.filter((f) => existsSync(join(dir, f)))], dir);
  if (spawnSync("git", ["diff", "--cached", "--quiet"], { cwd: dir }).status === 0) return log(`${repo.name}: nothing new`);
  run("git", ["commit", "-q", "-m", message], dir);
  run("git", ["pull", "-q", "--rebase", "origin", repo.branch], dir); // someone may have pushed during the download
  run("git", ["push", "-q", "origin", repo.branch], dir);
  log(`${repo.name}: data pushed`);
}

/** Build the current design and publish it, only when the live data is behind. */
async function deployDawaShield(dir) {
  const local = JSON.parse(readFileSync(join(dir, "public/data/meta.json"), "utf8"));
  const live = await fetch(`${LIVE.url}/data/meta.json?t=${Date.now()}`, { cache: "no-store" }).then((r) => r.json());
  if (live.version === local.version && live.lastChecked === local.lastChecked) return log("dawashield: live site already up to date");
  const target = JSON.parse(readFileSync(join(dir, ".firebaserc"), "utf8")).projects.default;
  log(`Deploy target: ${target}`);
  if (target !== LIVE.project) throw new Error(`unexpected deploy target ${target}`);
  const env = { VITE_RECAPTCHA_SITE_KEY: LIVE.siteKey };
  sh("npm ci --no-audit --no-fund", dir);
  sh("npm test", dir);
  sh("npm run build", dir, env);
  sh(`firebase deploy --only hosting --project ${LIVE.project} --non-interactive`, dir);
  const after = await fetch(`${LIVE.url}/data/meta.json?t=${Date.now()}`, { cache: "no-store" }).then((r) => r.json());
  if (after.lastChecked !== local.lastChecked) throw new Error("deployed, but the live site still shows the old date");
  log(`dawashield: published, live data date ${after.lastChecked}`);
}

const problems = [];
log("started");
try {
  const dirs = REPOS.map((r) => checkout(r));
  const source = dirs[0];
  const today = new Date().toISOString().slice(0, 10); // the pipeline dates its checks in UTC
  const out = run("python", ["-I", "data/build_dataset.py"], source, 30 * 60_000, OFFLINE_TEST ? { HTTPS_PROXY: "http://127.0.0.1:9", HTTP_PROXY: "http://127.0.0.1:9" } : {});
  const meta = JSON.parse(readFileSync(join(source, "public/data/meta.json"), "utf8"));
  if (out.includes("NOT PUBLISHED")) problems.push("CDSCO could not be checked; the last good data is still live. " + (out.split("NOT PUBLISHED")[1] ?? "").split("\n")[0]);
  else if (meta.lastChecked < today) problems.push(`Some official sources could not be checked (${meta.failed?.length ?? "?"} failures), so the check date stays at ${meta.lastChecked}.`);
  // The evaluation report is tied to the dataset (a test checks it), so it is regenerated with it.
  if (!out.includes("NOT PUBLISHED")) { sh("npm ci --no-audit --no-fund", source); sh("npx tsx scripts/eval-population.ts", source); }
  log(`download: ${meta.records} records, latest month ${meta.latestMonth}, last clean check ${meta.lastChecked}`);
  if (!out.includes("NOT PUBLISHED")) {
    REPOS.forEach((repo, i) => {
      try {
        if (i > 0) for (const f of FILES) if (existsSync(join(dirs[i], f))) copyFileSync(join(source, f), join(dirs[i], f));
        publish(dirs[i], repo, `data: daily CDSCO refresh ${today}`);
      } catch (e) { problems.push(`${repo.name}: ${e.message}`); }
    });
    try { await deployDawaShield(dirs[REPOS.findIndex((r) => r.name === "dawashield")]); } catch (e) { problems.push(`dawashield deploy: ${e.message}`); }
  }
} catch (e) {
  problems.push(e.message);
}

if (problems.length) {
  for (const p of problems) log("FAILED: " + p);
  // Best effort notice on GitHub; the separate watchdog covers the case where this PC cannot reach GitHub either.
  spawnSync("gh", ["issue", "create", "-R", "micneeraj/medlev", "--title", `${OFFLINE_TEST ? "TEST, ignore: " : ""}Daily CDSCO refresh failed ${new Date().toISOString().slice(0, 10)}`, "--body", `@micneeraj ${problems.join("\n\n")}\n\nLog: ${LOG}`], { timeout: 60_000, windowsHide: true });
  process.exit(1);
}
log("OK");
