// Never a dead end: the next thing to do when the name or batch number is not clear.
// This is not a result: no colour is shown.
import { useEffect, useState } from "react";
import { Camera, Home, Keyboard, Phone, RotateCcw, Store, Users } from "lucide-react";
import { useApp } from "../state";
import { Button, Page } from "../components/ui";
import { GuideLine, useSpokenLang } from "../components/GuideLine";
import { HELP } from "../content/guide";
import { NoneChoices } from "../components/NoneChoices";
import { getContacts, telHref } from "../lib/profile";

/** On a phone the tab bar lies over the bottom of the page: pinned buttons sit just above it.
 *  On a wide screen the page scrolls above the bar, so nothing needs to be added. */
function useTabBarHeight(): number {
  const [h, setH] = useState(0);
  useEffect(() => {
    const nav = document.querySelector("nav");
    if (!nav) return;
    const measure = () => setH(window.matchMedia("(min-width: 640px)").matches ? 0 : nav.offsetHeight);
    const watch = new ResizeObserver(measure);
    watch.observe(nav);
    measure();
    return () => watch.disconnect();
  }, []);
  return h;
}

export default function Help() {
  const tabBar = useTabBarHeight();
  const { screen, go, say } = useApp();
  const gl = useSpokenLang();
  const [contacts] = useState(getContacts);
  if (screen.name !== "help") return null;
  const { kind, medicine = "", from } = screen;
  const line = kind === "notfound" ? "not_found" : kind === "chemist" ? "chemist" : "batch_unclear";
  const call = telHref(contacts, kind === "chemist" ? "chemist" : "family");
  const type = () => go({ name: "type", prefill: { name: medicine }, focusBatch: true });
  const photo = () => go({ name: "photo", prefill: { name: medicine }, camera: true });
  const again = () => (from === "voice" ? go({ name: "voice", batchFor: medicine }) : from === "type" ? type() : photo());
  return (
    <Page title={(kind === "notfound" ? HELP.tryOther : HELP.notChecked)[gl]}>
      <div data-testid="help" data-kind={kind}>
        <GuideLine id={line} big onRepeat={() => void say(line)} />
        {kind !== "notfound" && (
          <div className="mt-6 grid gap-3" translate="no">
            <Button variant="secondary" icon={<RotateCcw size={22} />} onClick={again} data-testid="help-again">{HELP.tryAgain[gl]}</Button>
            {call && (
              <a href={call} className="flex min-h-14 items-center justify-center gap-2 rounded-full border-[1.5px] border-edge px-4 text-center text-[20px] font-semibold text-ink hover:bg-sand" data-testid="help-call">
                {kind === "chemist" ? <Store size={22} aria-hidden /> : <Users size={22} aria-hidden />}
                {(kind === "chemist" ? HELP.callChemist : HELP.callFamily)[gl]}
                {kind !== "chemist" && contacts.familyName ? ` (${contacts.familyName})` : ""}
                <Phone size={18} aria-hidden />
              </a>
            )}
            {kind === "chemist" && <Button variant="ghost" icon={<Home size={20} />} onClick={() => go({ name: "home" })}>{HELP.home[gl]}</Button>}
          </div>
        )}
        {/* Pinned to the bottom: photo and typing are always fully visible, however long the words above are. */}
        <div className="sticky mt-4 bg-paper py-2" style={{ bottom: tabBar }}>
          <NoneChoices lang={gl} onPhoto={photo} onType={type} />
        </div>
      </div>
    </Page>
  );
}
