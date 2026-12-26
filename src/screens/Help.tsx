// Never a dead end: the next thing to do when the name or batch number is not clear.
// This is not a result: no colour is shown.
import { useState } from "react";
import { Camera, Home, Keyboard, Phone, RotateCcw, Store, Users } from "lucide-react";
import { useApp } from "../state";
import { Button, Page } from "../components/ui";
import { GuideLine, useSpokenLang } from "../components/GuideLine";
import { HELP } from "../content/guide";
import { getContacts, telHref } from "../lib/profile";

export default function Help() {
  const { screen, go, say } = useApp();
  const gl = useSpokenLang();
  const [contacts] = useState(getContacts);
  if (screen.name !== "help") return null;
  const { kind, medicine = "", from } = screen;
  const line = kind === "notfound" ? "not_found" : kind === "chemist" ? "chemist" : "batch_unclear";
  const call = telHref(contacts, kind === "chemist" ? "chemist" : "family");
  const type = () => go({ name: "type", prefill: { name: medicine } });
  const photo = () => go({ name: "photo", prefill: { name: medicine } });
  const again = () => (from === "voice" ? go({ name: "voice", batchFor: medicine }) : from === "type" ? type() : photo());
  return (
    <Page title={(kind === "notfound" ? HELP.tryOther : HELP.notChecked)[gl]}>
      <div data-testid="help" data-kind={kind}>
        <GuideLine id={line} big onRepeat={() => void say(line)} />
        <div className="mt-6 grid gap-3" translate="no">
          {kind === "notfound" ? (
            <>
              <Button className="!min-h-20" icon={<Camera size={26} />} onClick={photo} data-testid="help-photo">{HELP.takePhoto[gl]}</Button>
              <Button variant="secondary" className="!min-h-20" icon={<Keyboard size={26} />} onClick={type} data-testid="help-type">{HELP.typeBatch[gl]}</Button>
            </>
          ) : (
            <>
              <Button icon={<RotateCcw size={22} />} onClick={again} data-testid="help-again">{HELP.tryAgain[gl]}</Button>
              <Button variant="secondary" icon={<Keyboard size={22} />} onClick={type} data-testid="help-type">{HELP.typeBatch[gl]}</Button>
              {call && (
                <a href={call} className="flex min-h-14 items-center justify-center gap-2 rounded-full border-[1.5px] border-edge px-4 text-center text-[20px] font-semibold text-ink hover:bg-sand" data-testid="help-call">
                  {kind === "chemist" ? <Store size={22} aria-hidden /> : <Users size={22} aria-hidden />}
                  {(kind === "chemist" ? HELP.callChemist : HELP.callFamily)[gl]}
                  {kind !== "chemist" && contacts.familyName ? ` (${contacts.familyName})` : ""}
                  <Phone size={18} aria-hidden />
                </a>
              )}
              {kind === "chemist" && <Button variant="ghost" icon={<Home size={20} />} onClick={() => go({ name: "home" })}>{HELP.home[gl]}</Button>}
            </>
          )}
        </div>
      </div>
    </Page>
  );
}
