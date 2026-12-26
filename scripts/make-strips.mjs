// Draws the SYNTHETIC strip photos used to compare photo-reading settings. Not real packs.
//   node scripts/make-strips.mjs
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

// name, maker, batch, expiry, and how the photo is spoiled. "unreadable" means the app must not return a batch.
export const STRIPS = [
  ["clean", "Telmisartan Tablets IP 40 mg", "Swiss Garnier Life Sciences", "251TTF014", "12/2027", {}],
  ["dash", "Pregabalin Capsules IP 300 mg", "Signature Phytochemical Industries", "531-761", "01/2029", {}],
  ["small", "Montelukast and Levocetirizine Tablets", "Hygeia Pharmaceuticals", "DML 062", "11/2027", { small: true }],
  ["sideways", "Paracetamol Tablets IP 650 mg", "Micro Labs Limited", "B0I8S5O1", "03/2028", { small: true, sideways: true }],
  ["tilt", "Pantoprazole Gastro-resistant Tablets 40 mg", "Alkem Laboratories Ltd", "O0BB815S", "07/2027", { rotate: 17 }],
  ["tilt-steep", "Metformin Tablets IP 500 mg", "USV Private Limited", "IL11O82", "09/2027", { rotate: -34 }],
  ["blur", "Amlodipine Tablets IP 5 mg", "Cipla Ltd", "S5G2ZB8", "05/2028", { blur: 2.2 }],
  ["glare", "Atorvastatin Tablets IP 10 mg", "Zydus Healthcare Ltd", "ZX8B30Q", "02/2028", { glare: 0.75 }],
  ["glare-tilt", "Azithromycin Tablets IP 500 mg", "Alembic Pharmaceuticals", "AGT1100", "03/2028", { glare: 0.7, rotate: 9 }],
  ["dim", "Aceclofenac and Paracetamol Tablets", "Aristo Pharmaceuticals", "ICHT6126", "08/2027", { dim: 0.45, blur: 0.8 }],
  ["small-blur", "Cetirizine Tablets IP 10 mg", "Dr. Reddy's Laboratories", "4032409", "10/2027", { small: true, blur: 1.4 }],
  ["heavy-blur", "Ranitidine Tablets IP 150 mg", "J.B. Chemicals", "KLM4471", "04/2028", { blur: 11, unreadable: true }],
  ["glare-over-batch", "Losartan Tablets IP 50 mg", "Torrent Pharmaceuticals", "QP7782X", "06/2028", { cover: true, unreadable: true }],
];

const html = ([, name, maker, batch, expiry, o]) => `<body style="margin:0;width:1500px;height:1125px;overflow:hidden;background:radial-gradient(#9b7d5c,#6d543c);display:grid;place-items:center;font-family:Arial;filter:brightness(${o.dim ?? 1})">
<div style="position:relative;width:1100px;transform:rotate(${o.rotate ?? -2}deg) scale(${o.rotate && Math.abs(o.rotate) > 25 ? 0.85 : 1});filter:blur(${o.blur ?? 0}px);background:repeating-linear-gradient(95deg,#d5d8dc 0 3px,#e6e8ea 3px 7px,#c9ccd1 7px 9px);border-radius:22px;padding:44px 54px;color:#1a2742;box-shadow:0 22px 44px #0007">
<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:22px;margin-bottom:30px">${'<i style="height:74px;border-radius:40px;background:radial-gradient(#f4f5f6,#aeb3ba);box-shadow:inset 0 -6px 12px #0003"></i>'.repeat(5)}</div>
<div style="font-size:48px;font-weight:700">${name}</div>
<div style="font-size:27px;margin:10px 0 18px">Store below 30°C. Protect from light. Dosage: as directed by the physician.</div>
<div style="font-size:${o.small ? 24 : 32}px">Mfd. by: ${maker}<br>Mfg. Lic. No.: MNB/05/123 &nbsp; M.R.P. Rs. 58.40 per 10 tablets</div>
<div id="b" style="position:relative;display:inline-block;margin-top:24px;font:700 ${o.small ? 23 : 42}px 'Courier New';${o.sideways ? "position:absolute;right:-96px;top:230px;transform:rotate(-90deg);white-space:nowrap;" : ""}">B.No. ${batch}<br>MFG. 01/2025<br>EXP. ${expiry}
${o.cover ? '<i style="position:absolute;left:100px;top:-24px;width:330px;height:92px;border-radius:50%;background:radial-gradient(#fff 55%,#fff0);filter:blur(5px)"></i>' : ""}</div>
<div style="font-size:19px;margin-top:22px;color:#8a1c1c">SAMPLE FOR TESTING. NOT A REAL PACK.</div>
${o.glare ? `<i style="position:absolute;inset:0;border-radius:22px;background:linear-gradient(112deg,#fff0 25%,rgba(255,255,255,${o.glare}) 36%,#fff0 47%,#fff0 60%,rgba(255,255,255,${o.glare * 0.7}) 68%,#fff0 78%)"></i>` : ""}
</div></body>`;

const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1500, height: 1125 }, deviceScaleFactor: 2 }); // 3000 x 2250, like a phone photo
for (const s of STRIPS) {
  await page.setContent(html(s));
  await page.screenshot({ path: `data/photo_bench/${s[0]}.jpg`, type: "jpeg", quality: 90 });
}
await b.close();
writeFileSync("data/photo_bench/labels.json", JSON.stringify(Object.fromEntries(STRIPS.map(([f, name, maker, batch, expiry, o]) => [`${f}.jpg`, { name, maker, batch, expiry, unreadable: !!o.unreadable }])), null, 1));
writeFileSync("data/photo_bench/README.md", "SYNTHETIC sample strips drawn by scripts/make-strips.mjs, to compare photo-reading settings. Not real packs, and not a measure of accuracy on real photos.\n");
console.log(STRIPS.length, "strips drawn");
