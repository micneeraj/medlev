// Stale data, failed checks and unclear batch numbers. None of these may ever read as GREY.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { matchMedicine } from "../src/lib/match";
import { dataWarning } from "../src/lib/freshness";
import { ACTION, NO_DATA, actionKey, spokenClip } from "../src/content/messages";
import type { AlertRecord, DatasetMeta } from "../src/lib/types";

const records = JSON.parse(readFileSync("public/data/nsq.json", "utf8")) as AlertRecord[];
const meta = (over: Partial<DatasetMeta> = {}) => ({ lastChecked: "2026-12-25", failed: [], latestMonth: "2026-10", ...over }) as DatasetMeta;
const today = new Date("2026-12-26T10:00:00+05:30");

describe("a check that cannot run is never GREY", () => {
  it("no official list on the phone -> could not check", () => {
    const r = matchMedicine({ name: "Telmisartan", batch: "251TTF014" }, []);
    expect(r).toMatchObject({ level: "UNREADABLE", reason: "no-data", records: [] });
    expect(actionKey(r.level, r.reason)).toBe("NO_DATA");
    expect(spokenClip(r.level, r.reason)).toBe("error");
    expect(NO_DATA.title.en).toContain("Could not check");
    expect(ACTION.NO_DATA.en).toContain("try again");
  });
});

describe("old or failed data is said out loud", () => {
  it("fresh data carries no warning", () => expect(dataWarning(meta(), today)).toBeNull());
  it("more than 7 days old -> stale", () => expect(dataWarning(meta({ lastChecked: "2026-12-17" }), today)).toBe("stale"));
  it("a source that failed in the last refresh -> partial", () => expect(dataWarning(meta({ failed: [{ month: "-", type: "PORTAL", error: "timed out" }] }), today)).toBe("partial"));
  it("no date at all -> stale", () => {
    expect(dataWarning(meta({ lastChecked: undefined as unknown as string }), today)).toBe("stale");
    expect(dataWarning(null, today)).toBe("stale");
  });
});

describe("an unclear batch number is AMBER, never silently corrected", () => {
  const real = records.find((r) => r.batchNorm === "251TTF014")!;
  it("the exact batch is RED", () => {
    expect(matchMedicine({ name: "Telmisartan 40mg", batch: "251TTF014", manufacturer: "Swiss Garnier" }, records).level).toBe("RED");
  });
  it.each(["251TTFO14", "251TTFOI4", "2SITTF014", "251TTF0I4"])("look-alike %s is AMBER near-batch", (batch) => {
    const r = matchMedicine({ name: real.name, batch, manufacturer: "Swiss Garnier" }, records);
    expect(r).toMatchObject({ level: "AMBER", reason: "near-batch" });
  });
  it("a made-up batch is GREY", () => {
    expect(matchMedicine({ batch: "ZZQX90817" }, records).level).toBe("GREY");
  });
  it("the GREY wording says it proves nothing, in all 7 languages", () => {
    for (const l of ["pa", "gu", "mr", "kn", "ta"]) {
      const d = JSON.parse(readFileSync(`public/i18n/${l}.json`, "utf8"));
      expect(d.exact["This does not prove the medicine is safe. Official alerts can be delayed."], l).toBeTruthy();
      expect(d.exact[NO_DATA.title.en], l).toBeTruthy();
      expect(d.exact["This list has not been updated for over a week. Newer alerts may be missing."], l).toBeTruthy();
    }
  });
});
