// What the app is saying, in large text, with repeat and mute.
import { useEffect } from "react";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useApp } from "../state";
import { cx } from "./ui";
import { GUIDE, HELP, type GuideId } from "../content/guide";

/** The language the person is hearing (regional ones fall back to Hindi offline). */
export function useSpokenLang() {
  const { lang, uiLang, regionalActive } = useApp();
  return regionalActive ? uiLang : lang;
}

export function GuideLine({ id, speak = true, onRepeat, big = false, className }: { id: GuideId; speak?: boolean; onRepeat?: () => void; big?: boolean; className?: string }) {
  const { say, muted, setMuted } = useApp();
  const gl = useSpokenLang();
  useEffect(() => { if (speak) void say(id); /* once, when this line appears */ }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const small = "inline-flex min-h-12 items-center gap-1.5 rounded-full border-[1.5px] border-edge px-4 text-[18px] font-semibold text-ink hover:bg-sand";
  return (
    <div className={className} data-testid="guide" data-clip={id}>
      <p className={cx("font-semibold leading-snug text-ink", big ? "text-[25px]" : "text-[21px]")} translate="no" data-testid="guide-text">{GUIDE[id][gl]}</p>
      <div className="mt-2 flex flex-wrap gap-2" translate="no">
        <button type="button" className={small} onClick={() => (onRepeat ? onRepeat() : void say(id))} data-testid="guide-repeat"><RotateCcw size={18} aria-hidden /> {HELP.repeat[gl]}</button>
        <button type="button" className={small} onClick={() => setMuted(!muted)} aria-pressed={muted} data-testid="guide-mute">
          {muted ? <><Volume2 size={18} aria-hidden /> {HELP.soundOn[gl]}</> : <><VolumeX size={18} aria-hidden /> {HELP.mute[gl]}</>}
        </button>
      </div>
    </div>
  );
}
