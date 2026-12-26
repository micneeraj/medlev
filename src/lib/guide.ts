// Plain rules for guiding the person: never a dead end, never GREY without a confirmed batch.
import type { MatchResult } from "./types";

let misses = 0;
/** The batch was not clear (again): first ask someone nearby, then the chemist. */
export function missedBatch(): "unclear" | "chemist" {
  misses += 1;
  return misses > 1 ? "chemist" : "unclear";
}
export function resetMisses(): void {
  misses = 0;
}

/** "No alert" needs a batch the person confirmed. Without one it could not be checked. */
export function noGreyWithoutBatch<T extends MatchResult>(result: T, batch: string | undefined): T | MatchResult {
  return result.level === "GREY" && !batch?.trim() ? { level: "UNREADABLE", reason: "unreadable", records: [] } : result;
}

/** "None of these", said instead of tapped, in the app's languages. */
export function isNoneOfThese(text: string): boolean {
  return /none of (these|them|the above)|not (any of )?these|कोई (भी )?नहीं|इनमें से नहीं|ਕੋਈ (ਵੀ )?ਨਹੀਂ|કોઈ (પણ )?નહીં|એકેય નહીં|यापैकी .*नाही|कोणतेही नाही|काहीच नाही|ಯಾವುದೂ (ಅಲ್ಲ|ಇಲ್ಲ)|எதுவும் இல்லை|இவை (எதுவும் )?இல்லை|koi nahi|inmein se nahi/i.test(text.trim());
}

/** From the latest test run. Missed: a flagged case not shown as such. False alarm: a warning that should not have been. */
export function testCounts(confusion: Record<string, Record<string, number>>, cases: number) {
  const n = (expected: string, shown: string[]) => shown.reduce((t, g) => t + (confusion[expected]?.[g] ?? 0), 0);
  return {
    cases,
    missed: n("RED", ["AMBER", "GREY", "UNREADABLE"]) + n("AMBER", ["GREY", "UNREADABLE"]),
    falseAlarms: n("AMBER", ["RED"]) + n("GREY", ["RED", "AMBER"]) + n("UNREADABLE", ["RED", "AMBER"]),
  };
}

/** The free voice or AI limit: the person is told, and types instead. Never a result. */
export const isVoiceLimit = (e: unknown): boolean => /voice-limit|\b429\b|quota|resource.?exhausted/i.test(String((e as Error)?.message ?? e));
