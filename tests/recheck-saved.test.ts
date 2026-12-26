import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { recheckCabinet, type Dataset } from "../src/lib/sync";
import { db } from "../src/lib/db";
import { MATCH_RULES } from "../src/lib/match";
import type { AlertRecord, Level, MatchReason } from "../src/lib/types";

const rec = { id: "x1", name: "Metformin Tablets IP 500 mg", batch: "IL11O82", batchNorm: "IL11O82", manufacturer: "Acme Labs", manufacturerName: "Acme Labs", manufacturerEntity: "ACME", month: "2026-11", type: "NSQ" } as unknown as AlertRecord;
const ds: Dataset = { meta: { version: "v1", lastChecked: new Date().toISOString() } as Dataset["meta"], records: [rec] };

/** A medicine saved by the older app: same list version, checked today, no rules number. */
const save = (batch: string, level: Level, reason: MatchReason) =>
  db.cabinet.add({ name: "Cetirizine", batch, manufacturer: "Cipla Ltd", addedAt: new Date().toISOString(), lastCheck: { level, reason, recordIds: [], version: "v1", at: new Date().toISOString() } });

// notify() looks for the browser's "self", which Node does not have.
(globalThis as { self?: unknown }).self = globalThis;
beforeEach(() => db.cabinet.clear());

describe("medicines saved before the look-alike rule", () => {
  it.each(["IL11082", "1L11O82", "IL11O82".replace("8", "B")])("a saved GREY look-alike %s becomes AMBER on the next open", async (batch) => {
    const id = await save(batch, "GREY", "none");
    const changed = await recheckCabinet(ds);
    const it_ = (await db.cabinet.get(id))!;
    expect(it_.lastCheck).toMatchObject({ level: "AMBER", reason: "near-batch", rules: MATCH_RULES });
    expect(changed.map((c) => c.id)).toContain(id);
  });
  it("an unrelated batch stays GREY, and is not checked again", async () => {
    const id = await save("QW7744", "GREY", "none");
    await recheckCabinet(ds);
    const first = (await db.cabinet.get(id))!.lastCheck!;
    expect(first.level).toBe("GREY");
    await recheckCabinet(ds);
    expect((await db.cabinet.get(id))!.lastCheck!.at).toBe(first.at);
  });
  it.each(["IL11082", "QW7744"])("a saved RED is never lowered (%s), even by Re-check all", async (batch) => {
    const id = await save(batch, "RED", "exact");
    await recheckCabinet(ds);
    await recheckCabinet(ds, true);
    expect((await db.cabinet.get(id))!.lastCheck!.level).toBe("RED");
  });
});
