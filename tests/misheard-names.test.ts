import { describe, expect, it } from "vitest";
import { matchSpoken } from "../src/lib/phonetic";
import { getDictionary } from "../src/lib/dictionary";
import records from "../public/data/nsq.json";

const dict = getDictionary(records as { name: string; brand?: string }[]);
const top = (heard: string) => matchSpoken(heard, dict, 4).map((m) => m.entry.name.toLowerCase());

// Speech-to-text often cuts a long medicine name into everyday words.
describe("a misheard medicine name is offered first", () => {
  for (const [heard, name] of [
    ["Tell me Satan", "telmisartan"], ["tell me sartan", "telmisartan"], ["met for min", "metformin"],
    ["am low the pin", "amlodipine"], ["pant o prazole", "pantoprazole"], ["a tor va statin", "atorvastatin"],
    ["para see tamol", "paracetamol"], ["Gregor Balin", "pregabalin"],
  ]) it(`${heard} -> ${name}`, () => expect(top(heard)[0]).toContain(name));
  it("always offers choices, so nothing is picked for the person", () => expect(top("Tell me Satan").length).toBeGreaterThan(1));
});
