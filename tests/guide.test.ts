import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { GUIDE, HELP } from "../src/content/guide";
import { isNoneOfThese, missedBatch, noGreyWithoutBatch, resetMisses, testCounts } from "../src/lib/guide";

const LANGS = ["hi", "en", "pa", "gu", "mr", "kn", "ta"] as const;

describe("spoken guide", () => {
  it("every line and button exists in all 7 languages, with a recording", () => {
    for (const [id, line] of Object.entries(GUIDE)) for (const l of LANGS) {
      expect(line[l], `${id} ${l}`).toBeTruthy();
      expect(existsSync(`public/audio/${l}/${id}.mp3`), `${l}/${id}.mp3`).toBe(true);
    }
    for (const label of Object.values(HELP)) for (const l of LANGS) expect(label[l]).toBeTruthy();
  });
  it("the tagline is in no spoken line", () => {
    for (const l of ["pa", "gu", "mr", "kn", "ta"]) {
      const clips = JSON.parse(readFileSync(`public/i18n/${l}.json`, "utf8")).clips as Record<string, string>;
      expect(clips.welcome).not.toMatch(/ਤੁਹਾਡਾ ਹੱਕ|તમારો હક|तुमचा हक्क|ನಿಮ್ಮ ಹಕ್ಕು|உங்கள் உரிமை/);
    }
    expect(GUIDE.welcome.en + GUIDE.welcome.hi).not.toMatch(/right to know|आपका हक़/);
  });
  it("first asks someone nearby, then the chemist", () => {
    resetMisses();
    expect([missedBatch(), missedBatch(), missedBatch()]).toEqual(["unclear", "chemist", "chemist"]);
    resetMisses();
    expect(missedBatch()).toBe("unclear");
  });
  it("never GREY without a confirmed batch", () => {
    const grey = { level: "GREY" as const, reason: "none" as const, records: [] };
    expect(noGreyWithoutBatch(grey, undefined).level).toBe("UNREADABLE");
    expect(noGreyWithoutBatch(grey, "  ").level).toBe("UNREADABLE");
    expect(noGreyWithoutBatch(grey, "AB123").level).toBe("GREY");
    expect(noGreyWithoutBatch({ ...grey, level: "AMBER" }, "").level).toBe("AMBER");
  });
  it("hears 'none of these'", () => {
    for (const s of ["None of these", "इनमें से कोई नहीं", "ਕੋਈ ਨਹੀਂ", "કોઈ નહીં", "यापैकी कोणतेही नाही", "ಯಾವುದೂ ಅಲ್ಲ", "எதுவும் இல்லை"]) expect(isNoneOfThese(s), s).toBe(true);
    for (const s of ["Dolo 650", "पैरासिटामोल"]) expect(isNoneOfThese(s)).toBe(false);
  });
});

describe("How Medlev checks numbers", () => {
  it("shows a real miss or false alarm, never a fixed 0", () => {
    const c = { RED: { RED: 9, GREY: 1 }, AMBER: { AMBER: 8, RED: 2 }, GREY: { GREY: 5, AMBER: 3 }, UNREADABLE: { UNREADABLE: 1 } };
    expect(testCounts(c, 29)).toEqual({ cases: 29, missed: 1, falseAlarms: 5 });
  });
});

describe("free limits", () => {
  it("a limit is recognised, other failures are not", async () => {
    const { isVoiceLimit } = await import("../src/lib/guide");
    for (const m of ["voice-limit", "[429 ] Quota exceeded", "RESOURCE_EXHAUSTED"]) expect(isVoiceLimit(new Error(m)), m).toBe(true);
    for (const m of ["voice-unavailable", "timeout", "network"]) expect(isVoiceLimit(new Error(m)), m).toBe(false);
  });
});
