// The two ways on when the name or batch is not right: photograph the strip, or type the batch number.
// Always both, the same size. No app state here, so it can be tested on its own.
import { Camera, Keyboard } from "lucide-react";
import { HELP } from "../content/guide";
import type { AppLang } from "../lib/i18n";

const BIG = "flex min-h-[72px] w-full items-center justify-center gap-3 rounded-[26px] border-[1.5px] border-edge px-4 py-3 text-center text-[21px] font-bold leading-snug text-ink hover:bg-sand";

export function NoneChoices({ lang, onPhoto, onType }: { lang: AppLang; onPhoto: () => void; onType: () => void }) {
  return (
    <div className="grid auto-rows-fr gap-3" translate="no" data-testid="none-choices">
      <button type="button" className={BIG} onClick={onPhoto} data-testid="help-photo"><Camera size={28} className="shrink-0" aria-hidden />{HELP.takePhoto[lang]}</button>
      <button type="button" className={BIG} onClick={onType} data-testid="help-type"><Keyboard size={28} className="shrink-0" aria-hidden />{HELP.typeBatch[lang]}</button>
    </div>
  );
}
