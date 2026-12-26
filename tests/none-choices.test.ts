import { readFileSync } from "node:fs";
import { createElement, isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { NoneChoices } from "../src/components/NoneChoices";
import { HELP } from "../src/content/guide";

const LANGS = ["en", "hi", "pa", "gu", "mr", "kn", "ta"] as const;
const src = (f: string) => readFileSync(f, "utf8");

describe("none of these: photo and typing, both", () => {
  it.each(LANGS)("%s shows both buttons", (lang) => {
    const html = renderToStaticMarkup(createElement(NoneChoices, { lang, onPhoto: () => {}, onType: () => {} }));
    expect(html).toContain(HELP.takePhoto[lang]);
    expect(html).toContain(HELP.typeBatch[lang]);
  });

  it("uses the asked-for Hindi words", () => {
    expect([HELP.takePhoto.hi, HELP.typeBatch.hi]).toEqual(["फोटो खींचिए", "बैच नंबर टाइप कीजिए"]);
  });

  it("each button calls its own action", () => {
    const onPhoto = vi.fn(), onType = vi.fn();
    const buttons = (NoneChoices({ lang: "hi", onPhoto, onType }).props.children as ReactElement<{ onClick: () => void; "data-testid": string }>[]).filter(isValidElement);
    buttons.find((b) => b.props["data-testid"] === "help-photo")!.props.onClick();
    expect([onPhoto.mock.calls.length, onType.mock.calls.length]).toEqual([1, 0]);
    buttons.find((b) => b.props["data-testid"] === "help-type")!.props.onClick();
    expect([onPhoto.mock.calls.length, onType.mock.calls.length]).toEqual([1, 1]);
  });

  it("the name list and the help screen open the camera and batch typing", () => {
    for (const file of ["src/screens/Voice.tsx", "src/screens/Help.tsx"]) {
      expect(src(file), file).toContain("<NoneChoices");
      expect(src(file), file).toMatch(/name: "photo", prefill: \{[^}]*\}, camera: true/);
      expect(src(file), file).toMatch(/name: "type", prefill: \{[^}]*\}, focusBatch: true/);
    }
    expect(src("src/screens/Voice.tsx")).not.toContain("noneOfThese");
  });

  it("every help screen (not found, unclear, chemist) offers both", () => {
    // NoneChoices is outside the kind !== "notfound" block, so it is on all three.
    expect(src("src/screens/Help.tsx")).toMatch(/\n        \)\}\s+\{\/\*[^\n]*\*\/\}\s+<div className="sticky[^\n]*>\s+<NoneChoices/);
  });

  it("no button or status text is in the male form", () => {
    for (const file of ["src/content/ui.ts", "src/components/VoiceConsent.tsx", "src/content/messages.ts", "src/screens/Photo.tsx"]) {
      expect(src(file), file).not.toMatch(/रहा हूँ|ऊँगा|ूँगा|लिहितो|बोलतो/);
    }
  });
});
