import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Camera, Cpu, Database, Download, Keyboard, Mic, Package, FileText, Sparkles, WifiOff } from "lucide-react";
import { DemoButtons } from "../components/Demo";
import { useApp } from "../state";
import { Disclaimer, LevelPill, LinkRow } from "../components/ui";
import { InfoToolNote } from "../components/ResultHead";
import { HomeScene } from "../components/HomeScene";
import { TopBar } from "../components/TopBar";
import { GuideLine, useSpokenLang } from "../components/GuideLine";
import { greet, useGreeting } from "../lib/greet";
import { stopClip } from "../lib/audio";
import { resetMisses } from "../lib/guide";
import { db, type CabinetItem } from "../lib/db";
import { expiryStatus } from "../lib/expiry";
import { monthLabel } from "../lib/format";
import { PROFILE_EVENT, dateLine, getNickname, greeting } from "../lib/profile";

export default function Home() {
  const { t, lang, go, dataMeta, cabinetVersion, say, download, muted } = useApp();
  const spokenLang = useSpokenLang();
  useEffect(resetMisses, []);
  const [items, setItems] = useState<CabinetItem[]>([]);
  const [nick, setNick] = useState(getNickname);
  useEffect(() => { const f = () => setNick(getNickname()); addEventListener(PROFILE_EVENT, f); return () => removeEventListener(PROFILE_EVENT, f); }, []);
  const now = new Date();
  useEffect(() => { db.cabinet.toArray().then(setItems); }, [cabinetVersion]);

  const alerts = items.filter((i) => i.lastCheck?.level === "RED" || i.lastCheck?.level === "AMBER").length;
  const expiring = items.filter((i) => ["soon", "expired"].includes(expiryStatus(i.expiry))).length;
  // Tapping the mic ends the greeting at once, and asks for the name.
  const startVoice = () => { stopClip(); void say("ask_name"); go({ name: "voice" }); };
  const greeting_ = useGreeting();
  const quiet = "flex min-h-14 items-center justify-center gap-2 rounded-full border-[1.5px] border-edge px-3 text-center text-[19px] font-semibold leading-tight text-ink hover:bg-sand active:scale-[0.98]";

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="pb-2">
      {/* First screen: the picture, one question, one blue button. */}
      <section className="first-screen flex flex-col">
        <div className="scene relative shrink-0">
          <HomeScene className="absolute inset-0 h-full w-full" />
          <TopBar brand className="relative px-4 text-ink [&_[data-testid=lang-button]]:bg-surface/85" />
        </div>
        <div className="flex flex-1 flex-col justify-evenly gap-3 px-6 py-3">
          <div>
            <p className="text-[18px] leading-snug text-muted">
              <span className="font-semibold text-ink" data-testid="greeting">{greeting(lang, nick, now)}</span>
              <span className="block" data-testid="today">{dateLine(lang, now)}</span>
            </p>
            <h1 className="sr-only" data-testid="hero">{t("homeQ")}</h1>
            <GuideLine id="welcome" speak={false} onRepeat={() => greet(spokenLang, muted)} className="home-welcome mt-2" />
          </div>
          <div>
            <button type="button" onClick={startVoice} data-testid="speak-btn" data-glow={greeting_ ? "1" : "0"} className={`block min-h-[72px] w-full rounded-full bg-cta text-white hover:bg-cta-deep active:scale-[0.98] ${greeting_ ? "glow" : ""}`}>
              <span className="flex items-center justify-center gap-3 px-5 py-4 text-[24px] font-semibold leading-tight" data-testid="check-btn-home">
                <Mic size={30} aria-hidden /> {t("tapToSpeak")}
              </span>
            </button>
            <div className="quiet-actions mt-3 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => go({ name: "photo" })} data-testid="photo-btn" className={quiet}><Camera size={22} className="shrink-0" aria-hidden />{t("photo")}</button>
              <button type="button" onClick={() => go({ name: "type" })} data-testid="type-btn" className={quiet}><Keyboard size={22} className="shrink-0" aria-hidden />{t("type")}</button>
            </div>
          </div>
        </div>
      </section>

      <div className="px-6 pt-4">
        {download && (
          <div className="mb-4 border-y border-line py-4" role="progressbar" aria-valuenow={Math.round((download.loaded / download.total) * 100)} aria-valuemin={0} aria-valuemax={100} data-testid="download-progress">
            <p className="flex items-start gap-2 text-[18px] font-semibold leading-snug">
              <Download size={19} className="mt-1 shrink-0" aria-hidden /> {lang === "hi" ? "सरकारी सूची फ़ोन में सहेज रहे हैं (एक बार)" : "Saving the official list to this phone (once)"}
            </p>
            <p className="num mt-1 text-[18px] text-muted">{(download.loaded / 1e6).toFixed(1)} / {(download.total / 1e6).toFixed(1)} MB</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand"><div className="h-full w-full origin-left rounded-full bg-ink transition-transform" style={{ transform: `scaleX(${Math.min(1, download.loaded / download.total)})` }} /></div>
          </div>
        )}

        <button type="button" onClick={() => go({ name: "cabinet" })} className="flex w-full items-center gap-4 border-y border-line py-5 text-left">
          <Package size={30} className="shrink-0 text-muted" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="lead block text-ink">{t("cabinet")}</span>
            <span className="mt-1 flex flex-wrap items-center gap-2 text-[18px] text-muted">
              {items.length} {t("saved")}
              {alerts > 0 && <LevelPill level="RED" label={`${alerts} ${t("needAttention")}`} />}
              {expiring > 0 && <span className="rounded-full border-[1.5px] border-edge px-3 py-0.5 font-semibold text-ink">{`${expiring} ${lang === "hi" ? "तारीख़" : "expiry"}`}</span>}
            </span>
          </span>
        </button>

        <p className="pt-5 text-[19px] leading-snug text-ink" data-testid="promise"><span className="lead block">{t("tagline")}</span><span className="mt-2 block text-muted">{t("promise")}</span></p>

        <ul className="py-6 text-[18px] leading-snug text-muted" data-testid="trust-strip">
          <li className="flex items-start gap-3 py-1.5"><FileText size={20} className="mt-0.5 shrink-0" aria-hidden /><span>{t("officialUpTo")} {dataMeta ? monthLabel(dataMeta.latestMonth, lang) : "…"}{lang === "hi" ? " तक" : ""}</span></li>
          <li className="flex items-start gap-3 py-1.5"><Database size={19} className="mt-0.5 shrink-0" aria-hidden /><span>{dataMeta ? dataMeta.records.toLocaleString("en-IN") : "…"} {t("recordsLower")}</span></li>
          <li className="flex items-start gap-3 py-1.5"><WifiOff size={19} className="mt-0.5 shrink-0" aria-hidden /><span>{t("worksOffline")}</span></li>
        </ul>

        <LinkRow icon={<Cpu size={24} />} onClick={() => go({ name: "how" })} testId="how-link">{lang === "hi" ? "यह कैसे काम करता है" : "How it works"}</LinkRow>
        <LinkRow icon={<Sparkles size={24} />} onClick={() => go({ name: "why" })} testId="why-link">{lang === "hi" ? "मेडलेव क्यों" : "Why Medlev"}</LinkRow>

        <DemoButtons className="border-t border-line py-6" />

        <InfoToolNote className="border-t border-line pt-6" />
        <Disclaimer className="my-4" />
      </div>
    </motion.div>
  );
}
