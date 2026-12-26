// The Medlev rebrand: the earlier name may appear only in the README origin note.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CLIPS } from "../src/content/messages";

const OLD = /dawa[\s_-]?shield|दवा ?कवच|ਦਵਾ ?ਕਵਚ|દવા ?કવચ|ದವಾ ?ಕವಚ|தவா ?கவச|दवा ?शील्ड|dawashield-hybrid|\bds-(lang|ui-lang|muted|push|nickname|contacts|profile|welcome|voice|first-run)/i;
const ROOTS = ["src", "public", "scripts", "i18n", "tests", "data", "eval", "docs", ".github", "index.html", "vite.config.ts", "package.json", "firebase.json", ".firebaserc", "firestore.rules", ".env.example", "DESIGN.md", "LICENSE"];
const TEXT = /\.(ts|tsx|js|mjs|json|css|html|md|svg|tsv|csv|yml|py|rules|example)$|LICENSE$|\.firebaserc$/;

function files(p: string): string[] {
  let s;
  try { s = statSync(p); } catch { return []; }
  if (s.isFile()) return TEXT.test(p) ? [p] : [];
  return readdirSync(p).flatMap((f) => (f === "raw" || f === "__pycache__" ? [] : files(join(p, f))));
}

describe("brand", () => {
  it("the earlier name is gone from everything except the README", () => {
    const hits = ROOTS.flatMap(files).filter((f) => !f.endsWith("brand.test.ts") && OLD.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });

  it("the web page, manifest and share image use the one public address", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain("https://medlev.web.app/og.png");
    expect(html).toContain("Your medicine. Your right to know.");
    expect(html).toContain("आपकी दवा, आपका हक़।");
    expect(readFileSync("vite.config.ts", "utf8")).toContain('short_name: "Medlev"');
  });

  it("the welcome clip says the approved line, without the tagline", () => {
    const w = CLIPS.find((c) => c.clip === "welcome")!.text;
    // Spelled "Med-lev" for the speaking voice, so the name is not read as "Med-live".
    expect(w.en).toBe("Namaste! Welcome to Med-lev. Please tap the mic button and tell me the name of your medicine.");
    expect(w.hi).toBe("नमस्कार! मेड-लेव में आपका स्वागत है। कृपया माइक का बटन दबाइए और अपनी दवा का नाम बताइए।");
    const lines: Record<string, string> = {
      pa: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਜੀ! ਮੈਡਲੇਵ੍ਹ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਮਾਈਕ ਦਾ ਬਟਨ ਦਬਾਓ ਅਤੇ ਆਪਣੀ ਦਵਾਈ ਦਾ ਨਾਮ ਦੱਸੋ।",
      gu: "નમસ્તે! મેડલેવમાં તમારું સ્વાગત છે. કૃપા કરીને માઇકનું બટન દબાવો અને તમારી દવાનું નામ કહો.",
      mr: "नमस्कार! मेडलेवमध्ये तुमचं स्वागत आहे. कृपया माइकचं बटण दाबा आणि तुमच्या औषधाचं नाव सांगा.",
      kn: "ನಮಸ್ಕಾರ! ಮೆಡ್‌ಲೆವ್‌ಗೆ ಸ್ವಾಗತ. ದಯವಿಟ್ಟು ಮೈಕ್ ಬಟನ್ ಒತ್ತಿ, ನಿಮ್ಮ ಔಷಧಿಯ ಹೆಸರು ಹೇಳಿ.",
      ta: "வணக்கம்! மெட்-லெவ்-க்கு உங்களை வரவேற்கிறோம். மைக் பட்டனை அழுத்தி, உங்கள் மருந்தின் பெயரைச் சொல்லுங்கள்.",
    };
    for (const [l, line] of Object.entries(lines)) expect(JSON.parse(readFileSync(`public/i18n/${l}.json`, "utf8")).clips.welcome).toBe(line);
  });

  it("no medicine is ever called sure or guaranteed", () => {
    for (const f of files("src")) expect(readFileSync(f, "utf8"), f).not.toMatch(/guaranteed|100% safe|surely safe/i);
  });
});
