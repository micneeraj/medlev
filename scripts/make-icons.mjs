// App icons and the share image, drawn from public/icon.svg. Run: node scripts/make-icons.mjs
import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const svg = readFileSync("public/icon.svg", "utf8");
const b = await chromium.launch();
for (const s of [192, 512]) {
  const p = await b.newPage({ viewport: { width: s, height: s } });
  await p.setContent(`<style>body{margin:0}</style>${svg.replace("<svg ", `<svg width="${s}" height="${s}" `)}`);
  await p.screenshot({ path: `public/icon-${s}.png` });
}
const font = (f) => `data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${f}`).toString("base64")}`;
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(`<style>
@font-face{font-family:Tiro;src:url(${font("tiro-devanagari-hindi/files/tiro-devanagari-hindi-latin-400-normal.woff2")})}
@font-face{font-family:TiroH;src:url(${font("tiro-devanagari-hindi/files/tiro-devanagari-hindi-devanagari-400-normal.woff2")})}
body{margin:0;width:1200px;height:630px;background:#F7F1E8;color:#1C1B1A;font-family:Tiro,TiroH,serif;display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box}
.row{display:flex;align-items:center;gap:32px}.name{font-size:112px;line-height:1}
.tag{font-size:58px;margin-top:56px}.hi{font-size:48px;margin-top:18px;color:#4A4741}
.url{font-size:30px;margin-top:56px;color:#6B443D}
</style>
<div class="row">${svg.replace("<svg ", '<svg width="150" height="150" style="border-radius:44px" ')}<div class="name">Medlev</div></div>
<div class="tag">Your medicine. Your right to know.</div>
<div class="hi">आपकी दवा, आपका हक़।</div>
<div class="url">medlev.web.app</div>`);
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: "public/og.png" });
await b.close();
