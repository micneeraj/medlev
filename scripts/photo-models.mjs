// Compares photo-reading settings on the synthetic strips by calling Firebase AI Logic directly,
// with images prepared by the app's own code (src/lib/image.ts).
//   APPCHECK_FILE=... node scripts/photo-models.mjs out.json model1,model2 3072,1600 [gapMs] [current|compact] [image ...]
import { readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright";

const [out, models, sizes, gap = "4200", kind = "compact", ...only] = process.argv.slice(2);
const APP = "1:368526048785:web:1f01304ded69aabd11fbb0";
const fb = readFileSync("src/lib/firebase.ts", "utf8");
const apiKey = fb.match(/apiKey: "([^"]+)"/)[1];
const labels = JSON.parse(readFileSync("data/photo_bench/labels.json", "utf8"));
const files = only.length ? only : Object.keys(labels);
const debug = JSON.parse(readFileSync(process.env.APPCHECK_FILE, "utf8")).token;
const ex = await fetch(`https://firebaseappcheck.googleapis.com/v1/projects/medlev-family/apps/${APP}:exchangeDebugToken?key=${apiKey}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ debugToken: debug }) });
const appCheck = (await ex.json()).token;
if (!appCheck) throw new Error("app check " + ex.status);

const lib = await build({ entryPoints: ["src/lib/image.ts"], bundle: true, write: false, format: "iife", globalName: "img" });
const b = await chromium.launch();
const page = await b.newPage();
await page.setContent("<p></p>");
await page.addScriptTag({ content: lib.outputFiles[0].text });
const prepare = (file, size) => page.evaluate(async ([b64, size]) => {
  const blob = await (await fetch("data:image/jpeg;base64," + b64)).blob();
  const full = (await window.img.preparePhoto(blob)).full;
  const bmp = await createImageBitmap(full);
  const k = Math.min(1, size / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", size < 3000 ? 0.85 : 0.92).split(",")[1];
}, [readFileSync(`data/photo_bench/${file}`).toString("base64"), size]);

const src = readFileSync("src/lib/ai.ts", "utf8");
const grab = (n) => eval(src.match(new RegExp(`export const ${n} =\\s*([\\s\\S]*?);\\n`))[1]);
const PROMPT = grab(kind === "current" ? "LABEL_PROMPT" : "FAST_LABEL_PROMPT");
const norm = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const rows = [];
for (const model of models.split(",")) for (const size of sizes.split(",").map(Number)) for (const file of files) {
  const data = await prepare(file, size);
  const generationConfig = { temperature: 0, responseMimeType: "application/json", ...(kind === "compact" ? { thinkingConfig: { thinkingLevel: "MINIMAL" } } : {}) };
  const t0 = performance.now();
  const res = await fetch(`https://firebasevertexai.googleapis.com/v1beta/projects/medlev-family/models/${model}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey, "X-Firebase-AppCheck": appCheck }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: PROMPT }, { inlineData: { mimeType: "image/jpeg", data } }] }], generationConfig }) });
  const ms = Math.round(performance.now() - t0);
  const body = await res.json().catch(() => ({}));
  let j = null;
  try { j = JSON.parse(body.candidates[0].content.parts.map((p) => p.text ?? "").join("")); } catch { /* none */ }
  const val = (k) => (j?.[k] && typeof j[k] === "object" ? j[k].value : j?.[k]) ?? "";
  const want = labels[file];
  const batch = val("batch") ? (norm(val("batch")) === norm(want.batch) ? "right" : "WRONG") : "none";
  rows.push({ model, size, file, ms, status: res.status, batch, read: val("batch"), expiry: val("expiry"), name: val("name"), quality: j?.image_quality, raw: j });
  console.log(`${model.replace("gemini-", "").padEnd(16)} ${size} ${file.padEnd(22)} ${String(ms).padStart(6)}ms ${res.status === 200 ? batch : res.status + " " + body.error?.message?.slice(0, 80)} ${val("batch")} / ${val("expiry")} ${j?.image_quality ?? ""}`);
  writeFileSync(out, JSON.stringify(rows));
  await new Promise((r) => setTimeout(r, +gap));
}
await b.close();
