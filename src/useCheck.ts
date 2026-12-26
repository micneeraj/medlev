import { useApp, type CheckInput } from "./state";
import { matchMedicine } from "./lib/match";
import { gate } from "./lib/freshness";
import { missedBatch, noGreyWithoutBatch, resetMisses } from "./lib/guide";
import { spokenClip } from "./content/messages";

/** Runs the plain-code match and opens the result screen with its fixed clip:
 *  colour + one clear sentence first, details after. */
export function useRunCheck() {
  const { dataset, setCheck, go, say } = useApp();
  return (input: CheckInput, cabinetId?: number) => {
    const records = dataset?.records ?? [];
    const t0 = performance.now();
    const raw = matchMedicine(input, records);
    // With the official list on the phone, an unclear batch is not a result: show what to do next.
    if (records.length && noGreyWithoutBatch(raw, input.batch).level === "UNREADABLE") {
      go({ name: "help", kind: missedBatch(), medicine: input.name, from: input.understood?.via === "speech" ? "voice" : input.understood?.via === "photo" ? "photo" : "type" });
      return;
    }
    resetMisses();
    const result = noGreyWithoutBatch(gate(raw, dataset?.meta), input.batch);
    const matchMs = Math.max(1, Math.round(performance.now() - t0));
    setCheck({ input, result, at: new Date().toISOString(), cabinetId, matchMs, searched: records.length });
    go({ name: "result" });
    say(spokenClip(result.level, result.reason, result.records[0]?.type));
  };
}
