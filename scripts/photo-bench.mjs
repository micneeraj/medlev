// Times photo reading on the live site, step by step, on the synthetic strips.
//   node scripts/photo-bench.mjs out.json [image ...]
// APPCHECK_FILE points at a JSON with a temporary App Check debug token (automated browsers are refused otherwise).
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const [out, ...only] = process.argv.slice(2);
const SITE = process.env.SITE || "https://medlev.web.app";
const labels = JSON.parse(readFileSync("data/photo_bench/labels.json", "utf8"));
const files = only.length ? only : Object.keys(labels);
const token = JSON.parse(readFileSync(process.env.APPCHECK_FILE, "utf8")).token;
const norm = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
await ctx.addInitScript((t) => { self.FIREBASE_APPCHECK_DEBUG_TOKEN = t; if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); for (const [k, v] of [["first-run-v2", "1"], ["welcome-v1", "1"], ["ui-lang", "en"], ["lang", "en"], ["muted", "1"], ["lang-picked", "1"]]) localStorage.setItem(`ml-${k}`, v); } }, token);
const rows = [];
for (const file of files) {
  const want = labels[file];
  const page = await ctx.newPage();
  let t0 = 0;
  const calls = [], check = [];
  const at = () => Math.round(performance.now() - t0);
  page.on("request", (r) => {
    if (/:generateContent/.test(r.url()) && r.method() === "POST") calls.push({ r, start: at(), kb: Math.round((r.postDataBuffer()?.length ?? 0) / 1024), model: r.url().split("/models/")[1].split(":")[0] });
    if (/firebaseappcheck\.googleapis\.com.*exchange/.test(r.url()) && r.method() === "POST") check.push({ r, start: at() });
  });
  page.on("requestfinished", async (r) => {
    const c = calls.find((x) => x.r === r) ?? check.find((x) => x.r === r);
    if (!c) return;
    c.end = at();
    const res = await r.response();
    c.status = res?.status();
    const t = r.timing();
    c.sentMs = Math.round(t.responseStart - t.requestStart); // upload plus model time
    if (c.kb != null) { try { const u = (await res.json()).usageMetadata; c.thinking = u?.thoughtsTokenCount ?? 0; } catch { /* error body */ } }
  });
  await page.goto(SITE, { waitUntil: "networkidle" });
  await page.getByTestId("photo-btn").click();
  await page.waitForTimeout(2500); // the person aiming the camera
  t0 = performance.now();
  await page.getByTestId("photo-input").setInputFiles(`data/photo_bench/${file}`);
  const done = page.locator('[data-testid="confirm-screen"], [data-testid="closer-photo"], [data-testid="ask-nearby"]').first();
  let got = { outcome: "timeout" };
  try {
    await done.waitFor({ timeout: 90000 });
    const total = at();
    const confirm = await page.getByTestId("confirm-screen").count();
    got = { outcome: confirm ? "read" : (await page.getByTestId("closer-photo").count()) ? "asked-closer" : "failed", total };
    if (confirm) for (const k of ["name", "manufacturer", "batch", "expiry"]) got[k] = await page.getByTestId(`input-${k}`).inputValue();
    if (confirm) got.batchFlagged = (await page.getByTestId("field-batch").getAttribute("data-uncertain")) === "1";
  } catch { got.total = at(); }
  await page.waitForTimeout(300);
  const readBatch = got.outcome === "read" ? got.batch : "";
  // wrong = a batch was shown that is not the printed one. An empty batch is "not read", never "wrong".
  const batch = readBatch ? (norm(readBatch) === norm(want.batch) ? "right" : "WRONG") : "not read";
  const row = { file, want: want.batch, batchResult: batch, ...got, prepMs: calls[0]?.start, checkMs: check[0]?.sentMs ?? 0, calls: calls.map(({ r, ...c }) => c) };
  rows.push(row);
  console.log(`${file.padEnd(22)} ${String(row.total).padStart(6)} ms | ${row.batchResult.padEnd(8)} ${readBatch || ""} (printed ${want.batch}) | ${got.outcome} | before first call ${row.prepMs} ms, check ${row.checkMs} ms | ` + row.calls.map((c) => `${c.model.replace("gemini-", "")} ${c.status} ${c.start}->${c.end ?? "?"} ${c.kb}KB think=${c.thinking ?? "-"}`).join("; "));
  writeFileSync(out, JSON.stringify(rows, null, 1));
  await page.close();
  if (calls.some((c) => c.status === 429)) { console.log("daily or per-minute limit reached: stopping"); break; }
  if (process.env.GAP) await new Promise((r) => setTimeout(r, +process.env.GAP));
}
await b.close();
