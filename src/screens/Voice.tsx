import { useEffect, useRef, useState } from "react";
import { VoiceConsent, giveVoiceConsent, hasVoiceConsent } from "../components/VoiceConsent";
import { sarvamOn, sarvamTranscribe } from "../lib/sarvam";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, ChevronRight, Grid3x3, Keyboard, Mic, Pill, RotateCcw, Search } from "lucide-react";
import { useApp } from "../state";
import { Button, ErrorCard, Field, Page, SourceChip, Spinner, inputCls, cx } from "../components/ui";
import { MicButton } from "../components/MicButton";
import { BatchKeypad } from "../components/Keypad";
import { initialHearing, listen, recordInstead, speechSupported as browserSpeech, type Listener } from "../lib/speech";
import { record, recordingSupported, type Recording } from "../lib/recorder";
import { transliterateName } from "../lib/indic";
import { isRegional, type AppLang } from "../lib/i18n";
import { candidatesFromSpeech, transcribeAudio, traceStart, traceTake, type AiStep } from "../lib/ai";
import { matchSpoken, matchSpokenRegional, toDevanagari } from "../lib/phonetic";
import { extractRegionalBatch } from "../lib/spokenNumber";
import { getDictionary } from "../lib/dictionary";
import { VOICE } from "../content/messages";
import { NoneChoices } from "../components/NoneChoices";
import { HELP } from "../content/guide";
import { GuideLine, useSpokenLang } from "../components/GuideLine";
import { isNoneOfThese, isVoiceLimit, missedBatch } from "../lib/guide";
import { speechErrorKey, type ErrorKey } from "../lib/errors";
import { useRunCheck } from "../useCheck";
import { extractSpokenBatch, medicinePhrase, type SpokenBatch } from "../lib/spokenBatch";
import type { Source } from "../lib/types";
import { stopClip } from "../lib/audio";
import { createPressGesture, holdStart, isOwnPrompt, listenAfter, promptTexts, releaseAction, tapStart, voiceTrace, wait, CLIP_GAP_MS, TAP_STOP_WAIT_MS } from "../lib/voiceFlow";
import { createBatchMic, type BatchMic } from "../lib/batchMic";
import { transcribeBatch } from "../lib/ai";
import { NO_MENU } from "../components/MicButton";

type Step = "listen" | "think" | "pick" | "batch";

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

export default function Voice() {
  const { t, lang, uiLang, regionalActive, regionalDict, go, dataset, say, afterSpeech, noteAi, online } = useApp();
  // Speech locale: the picked regional language while it is active, else Hindi / English.
  const speechLang = regionalActive ? uiLang : lang;
  // How we hear: browser recognition in every language (regional ones with their own code, ta-IN etc.).
  // It switches to recording + Gemini transcript once, and stays there, when recognition is unavailable
  // or fails (see recordInstead). Recording is also the start where there is no browser recognition
  // (iPhone). Mic is hidden only when neither path exists.
  const [hearing, setHearing] = useState<"browser" | "record">(sarvamOn() ? "record" : initialHearing(browserSpeech));
  // Nothing opens the microphone until the person has read what happens to their voice and agreed.
  const [consent, setConsent] = useState(hasVoiceConsent);
  const hearingRef = useRef(hearing);
  hearingRef.current = hearing;
  const speechSupported = hearing === "browser" || recordingSupported();
  const [processing, setProcessing] = useState(false);
  const [offlineVoice, setOfflineVoice] = useState(false);
  const clipRec = useRef<Recording | null>(null);
  const runCheck = useRunCheck();
  // Reached from a slow or unavailable photo read: ask only for the batch number.
  const { screen } = useApp();
  const batchFor = screen.name === "voice" ? screen.batchFor : undefined;
  const [step, setStep] = useState<Step>(batchFor === undefined ? "listen" : "batch");
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const [aiSource, setAiSource] = useState<Source | null>(null);
  const [steps, setSteps] = useState<AiStep[]>([]);
  const [errKey, setErrKey] = useState<ErrorKey | null>(null);
  const [name, setName] = useState(batchFor ?? "");
  const [batch, setBatch] = useState("");
  const [batchListening, setBatchListening] = useState(false);
  const [batchHolding, setBatchHolding] = useState(false);
  const [keypad, setKeypad] = useState(false);
  const rec = useRef<Listener | null>(null);
  // The current step, for callbacks made earlier. A listen started on an older step is ignored.
  const stepRef = useRef<Step>(step);
  stepRef.current = step;
  const gen = useRef(0);
  const toTyping = (medicine = name) => go({ name: "type", prefill: { name: medicine }, limit: true });
  // Once the limit message is up, the mic's own "nothing heard" must not replace it.
  const help = (kind: "notfound" | "unclear" | "chemist", medicine = name) => { if (limitHit.current) return; go({ name: "help", kind, medicine, from: "voice" }); };
  // Batch number heard in the medicine utterance ("Dolo batch 251TTF014"), used on the confirm screen.
  const heardBatch = useRef<SpokenBatch | null>(null);
  // Bumped by every user action and every new prompt: an older "listen after the prompt" is dropped.
  const autoTok = useRef(0);
  const alive = useRef(true);
  // The mic is open (browser recogniser or recorder) and not yet closed.
  const micOn = useRef(false);
  // Echo guard: how many times we have quietly listened again in a row.
  const echoRetries = useRef(0);
  const holdAt = useRef(0);
  // Hold released before the mic had finished opening: stop it as soon as it opens.
  const releasePending = useRef(false);
  const [holding, setHolding] = useState(false);

  /** Every prompt the app can speak in this language (what the mic must never search). */
  const prompts = () => promptTexts(speechLang, regionalDict?.dict.clips);

  /** The mic heard the app's own prompt: never search it. Listen once more, quietly; the second time, stop quietly. */
  function echoed(text: string): boolean {
    if (!isOwnPrompt(text, prompts())) return false;
    if (echoRetries.current < 1) {
      echoRetries.current++;
      const tok = autoTok.current;
      void wait(CLIP_GAP_MS).then(() => { if (alive.current && tok === autoTok.current) void startListening(); });
    } else {
      echoRetries.current = 0;
      setListening(false);
      help("notfound");
    }
    return true;
  }

  /** Speak a prompt, then open the mic once it has really finished (plus a short gap). */
  function promptThenListen(clip: string) {
    const tok = ++autoTok.current;
    void listenAfter(say(clip), () => { if (speechSupported) void startListening(); }, () => alive.current && tok === autoTok.current);
  }

  const startListening = async () => {
    if (micOn.current || !hasVoiceConsent()) return;
    micOn.current = true;
    const g = ++gen.current;
    const picking = stepRef.current === "pick";
    setErrKey(null);
    setOfflineVoice(false);
    setTranscript("");
    if (hearingRef.current === "record") return startRecording();
    setListening(true);
    const r = await listen(speechLang, (txt) => { if (!isOwnPrompt(txt, prompts())) setTranscript(txt); }, (final, err) => {
      if (g !== gen.current) return;
      rec.current = null;
      micOn.current = false;
      setListening(false);
      if (final) { if (!echoed(final)) void understand(final); }
      else if (err && recordInstead(speechLang, err) && recordingSupported()) {
        // Browser recognition is unavailable here (or, in a regional language, heard nothing): record and transcribe instead.
        setHearing("record");
        hearingRef.current = "record";
        void startRecording();
      } else if (err && !picking) { setErrKey(speechErrorKey(err)); say(VOICE.fallback.clip); }
    });
    rec.current = r;
    if (!r) { micOn.current = false; setListening(false); return; }
    if (releasePending.current) { releasePending.current = false; r.stop(); }
  };

  async function startRecording() {
    if (!navigator.onLine) { micOn.current = false; setOfflineVoice(true); return; }
    setListening(true);
    const g = gen.current;
    const picking = stepRef.current === "pick";
    const r = await record(async (clip, err) => {
      if (g !== gen.current) return;
      clipRec.current = null;
      micOn.current = false;
      setListening(false);
      if (err) { if (!picking) { setErrKey(speechErrorKey(err)); say(VOICE.fallback.clip); } return; }
      if (!clip) return;
      if (!navigator.onLine) { setOfflineVoice(true); return; }
      setProcessing(true);
      try {
        const res = sarvamOn()
          ? { value: await sarvamTranscribe(clip, speechLang), source: null }
          : await withTimeout(transcribeAudio(clip, speechLang), 60000);
        if (res.source) noteAi(res.source);
        if (!res.value) { if (!picking) help("notfound"); return; }
        if (echoed(res.value)) return;
        setTranscript(res.value);
        await understand(res.value, true);
      } catch (e) {
        if (isVoiceLimit(e)) { toTyping(); return; }
        setErrKey(navigator.onLine ? (String((e as Error)?.message).includes("timeout") ? "timeout" : "aiUnavailable") : "network");
        say(VOICE.fallback.clip);
      } finally {
        setProcessing(false);
      }
    });
    clipRec.current = r;
    if (!r) { micOn.current = false; setListening(false); return; }
    if (releasePending.current) { releasePending.current = false; r.stop(); }
  }

  const stopListening = () => { rec.current?.stop(); clipRec.current?.stop(); };

  // Mic tapped (press under 400 ms): while listening it stops; while idle the voice is cut, then we listen.
  const onTap = () => {
    autoTok.current++;
    echoRetries.current = 0;
    if (listening) { stopListening(); return; }
    if (processing) return;
    void tapStart({ stopClip, startListening: () => { if (alive.current) void startListening(); } });
  };

  // Press-and-hold: cut the voice and listen at once, while held.
  const onHoldStart = () => {
    autoTok.current++;
    echoRetries.current = 0;
    holdAt.current = Date.now();
    releasePending.current = false;
    setHolding(true);
    holdStart({ stopClip, startListening: () => { if (alive.current) void startListening(); } });
  };

  // Released: send what was said. A hold with too little audio keeps listening as a normal tap.
  const onHoldEnd = () => {
    setHolding(false);
    if (releaseAction(Date.now() - holdAt.current) === "keep") return;
    if (rec.current) { rec.current.stop(); return; }
    if (clipRec.current) { clipRec.current.stop(); return; }
    releasePending.current = true; // still opening the mic: stop as soon as it is open
  };

  useEffect(() => {
    // Listen only after the welcome clip has really finished (plus a short gap).
    alive.current = true;
    const tok = ++autoTok.current;
    if (speechSupported && consent && batchFor !== undefined) batchCtl.current?.promptThenListen(say(VOICE.askBatch.clip));
    else if (speechSupported && consent) void listenAfter(afterSpeech(), () => void startListening(), () => alive.current && tok === autoTok.current);
    return () => { alive.current = false; rec.current?.stop(); clipRec.current?.cancel(); batchCtl.current?.cancelPending(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consent]);

  async function understand(text: string, transcribed = false) {
    echoRetries.current = 0;
    if (isNoneOfThese(text)) { help("notfound", ""); return; }
    // On the choice screen only "none of these" is taken by voice: a name is never chosen for the person.
    if (stepRef.current === "pick") return;
    setStep("think");
    heardBatch.current = extractSpokenBatch(text, true);
    // The batch words are not part of the medicine name: match only the phrase before "batch".
    const phrase = medicinePhrase(text);
    const records = dataset?.records ?? [];
    // 1. Rule-based, offline: fuzzy + phonetic match against the medicine dictionary.
    const dict = getDictionary(records);
    // A regional transcript is tried as heard, then as the English words in it ("Dolo 650"). Hindi / English as before.
    const local = (isRegional(speechLang) ? matchSpokenRegional(phrase, dict, 4).matches : matchSpoken(phrase, dict, 4)).map((m) => m.entry.name);
    // 2. Extra, only when available: AI candidates (Nano on device, else Flash in cloud).
    let aiNames: string[] = [];
    let limited = false;
    if (!transcribed) traceStart(); // keep the transcription step in the trace
    if (online) {
      try {
        const r = await withTimeout(candidatesFromSpeech(phrase), local.length ? 6000 : 12000);
        aiNames = r.value.flatMap((n) => matchSpoken(n, dict, 1).map((m) => m.entry.name));
        setAiSource(r.source);
        noteAi(r.source);
      } catch (e) {
        limited = isVoiceLimit(e);
        setAiSource(null);
      }
    }
    setSteps(traceTake());
    const seen = new Set<string>();
    // Names both methods agree on first, then the rule-based list, then AI-only names.
    const agreed = local.filter((n) => aiNames.includes(n));
    const merged = [...agreed, ...local, ...aiNames].filter((n) => {
      const k = n.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 4);
    // The list on the phone found nothing and the helper is over its limit: say so, offer typing.
    if (!merged.length) { if (limited) toTyping(""); else help("notfound", ""); return; }
    setOptions(merged);
    setStep("pick");
    // Then listen, for the name or "none of these".
    stepRef.current = "pick";
    promptThenListen(VOICE.pickOption.clip);
  }

  /** What was heard and understood, for the result's pipeline strip. */
  const spoken = () => ({
    readSource: aiSource ?? undefined,
    understood: { via: "speech" as const, heard: transcript, items: [{ label: { hi: "दवा", en: "Medicine" }, value: name }] },
    aiSteps: steps,
  });

  /** Go to the confirm screen with the spoken batch as an editable candidate (nothing is checked yet). */
  function toConfirm(medicine: string, sb: SpokenBatch) {
    go({ name: "photo", prefill: { name: medicine, spoken: sb } });
  }

  /** Close the mic and forget what it was about to hear. */
  function hush() {
    autoTok.current++;
    gen.current++;
    rec.current?.stop();
    clipRec.current?.cancel();
    rec.current = null;
    clipRec.current = null;
    micOn.current = false;
    setListening(false);
  }

  function pick(n: string) {
    hush();
    stopClip();
    setName(n);
    const sb = heardBatch.current;
    if (sb?.status === "ok" || sb?.status === "ambiguous") { toConfirm(n, sb); return; }
    // Batch words were heard but are incomplete: open manual entry, never guess.
    if (sb?.status === "incomplete") { go({ name: "type", prefill: { name: n } }); return; }
    setStep("batch");
    batchCtl.current?.promptThenListen(say(VOICE.askBatch.clip));
  }

  // Batch mic: browser recognition (English) first, record and transcribe when that is unavailable,
  // refused (iPhone home-screen apps) or silent for 8 s.
  // Same tap / hold / echo rules as the medicine mic (see lib/batchMic.ts). The deps read the latest render.
  const bd = useRef({
    onHeard: (_t: string) => {},
    onFail: () => {},
    prompts: (): string[] => [],
    browser: (): boolean => false,
    lang: (): AppLang => "hi" as AppLang,
    listenLang: (): AppLang => "hi" as AppLang,
  });
  bd.current = {
    onHeard: (text: string) => {
      // Regional languages: digits said in the language, native digits and round numbers are read too.
      const sb = isRegional(speechLang) ? extractRegionalBatch(text) : extractSpokenBatch(text, false);
      voiceTrace("batch-extract", { text, candidate: sb.candidate, status: sb.status });
      if (sb.status === "ok" || sb.status === "ambiguous") { toConfirm(name, sb); }
      else help(missedBatch()); // heard, but not a clear batch number: never guess
    },
    onFail: () => help(limitHit.current ? "notfound" : missedBatch()),
    prompts,
    // Browser recognition unless it already failed on this screen (the medicine mic then switched to recording).
    // A regional language always tries it first, in English (batch letters are read in English): the medicine
    // mic having fallen back for ta-IN etc. says nothing about en-IN. batchMic itself falls back once, with no loop.
    browser: () => browserSpeech && (isRegional(speechLang) || hearingRef.current === "browser") && !sarvamOn(),
    lang: () => speechLang,
    listenLang: () => (isRegional(speechLang) ? "en" : speechLang) as AppLang,
  };
  const gl = useSpokenLang();
  const limitHit = useRef(false);
  const batchCtl = useRef<BatchMic | null>(null);
  if (!batchCtl.current) {
    batchCtl.current = createBatchMic({
      browser: () => bd.current.browser(),
      canRecord: recordingSupported,
      stopClip,
      wait,
      now: () => Date.now(),
      // Batch letters are read in English: hi / en listen in their own language, a regional language listens in English (en-IN).
      // Gemini, the fallback, is told the app's language.
      listen: (onText, onEnd) => listen(bd.current.listenLang(), onText, onEnd),
      record: (onDone) => record(onDone),
      // A regional batch that falls back to Gemini must not wait for ever (the medicine mic gives up after 60 s too).
      // Hindi / English: no limit, as before.
      transcribe: async (clip) => {
        try {
          if (sarvamOn()) return await sarvamTranscribe(clip, bd.current.listenLang());
          const p = transcribeBatch(clip, bd.current.lang());
          const r = await (isRegional(bd.current.lang()) ? withTimeout(p, 60000) : p);
          noteAi(r.source);
          return r.value;
        } catch (e) {
          if (isVoiceLimit(e)) { limitHit.current = true; toTyping(); }
          throw e;
        }
      },
      prompts: () => bd.current.prompts(),
      onBusy: (b) => setBatchListening(b),
      onHeard: (text) => bd.current.onHeard(text),
      onFail: () => bd.current.onFail(),
    });
  }
  const batchGesture = useRef<ReturnType<typeof createPressGesture> | null>(null);
  if (!batchGesture.current) {
    batchGesture.current = createPressGesture({
      onTap: () => void batchCtl.current?.tap(),
      onHoldStart: () => { setBatchHolding(true); batchCtl.current?.holdStart(); },
      onHoldEnd: () => { setBatchHolding(false); batchCtl.current?.holdEnd(); },
    });
  }

  if (!consent) return <VoiceConsent lang={speechLang} onYes={() => { giveVoiceConsent(); setConsent(true); }} onNo={() => go({ name: "type" })} />;

  return (
    <Page>
      <div className="h-3" />
      <AnimatePresence mode="wait">
        {step === "listen" && (
          <motion.div key="listen" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col items-center">
            <GuideLine id="ask_name" speak={false} big onRepeat={() => { hush(); promptThenListen(VOICE.askName.clip); }} className="mt-2 w-full" />
            {speechSupported && (
              <div className="mt-2">
                <MicButton
                  listening={listening}
                  holding={holding}
                  label={listening ? t("listening") : t("tapOrHold")}
                  size={164}
                  onTap={onTap}
                  onHoldStart={onHoldStart}
                  onHoldEnd={onHoldEnd}
                />
              </div>
            )}
            <div className="min-h-[92px] w-full" aria-live="polite">
              {holding && <p className="text-center text-[20px] font-semibold text-ink" data-testid="hold-state">{t("recordingRelease")}</p>}
              {!holding && listening && !transcript && <p className="text-center text-[20px] font-semibold text-ink" data-testid="voice-state">{t("listening")}</p>}
              {speechSupported && !listening && !transcript && !processing && !errKey && <p className="text-center text-[19px] leading-snug text-muted" data-testid="mic-hint">{t("holdHint")}</p>}
              {listening && hearing === "record" && !holding && <p className="mt-1 text-center text-[18px] leading-snug text-muted">{t("recordHint")}</p>}
              {processing && <div data-testid="voice-processing"><Spinner label={t("processingSpeech")} /></div>}
              {offlineVoice && <p className="text-center text-[20px] font-medium text-ink" data-testid="voice-offline">{t("voiceOffline")}</p>}
              {transcript && (
                <div className="text-center">
                  <p className="text-[18px] text-muted">{t("youSaid")}</p>
                  <p className="lead mt-1 text-ink" data-testid="transcript">“{transcript}”</p>
                </div>
              )}
              {errKey && !listening && speechSupported && (
                <div className="mt-2"><ErrorCard k={errKey} on={{ retry: () => void startListening(), type: () => go({ name: "type" }) }} /></div>
              )}
              {!speechSupported && <ErrorCard k="micUnavailable" on={{ type: () => go({ name: "type" }) }} />}
            </div>
            <div className="mt-4 grid w-full grid-cols-2 gap-3">
              <Button variant="secondary" icon={<Keyboard size={22} />} onClick={() => go({ name: "type" })}>{t("type")}</Button>
              <Button variant="secondary" icon={<Camera size={22} />} onClick={() => go({ name: "photo" })}>{t("photo")}</Button>
            </div>
          </motion.div>
        )}

        {step === "think" && (
          <motion.div key="think" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="mt-4 text-center">
              <p className="text-[18px] text-muted">{t("youSaid")}</p>
              <p className="title mt-2 text-ink">“{transcript}”</p>
            </div>
            <Spinner label={t("thinking")} />
          </motion.div>
        )}

        {step === "pick" && (
          <motion.div key="pick" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <p className="text-[18px] text-muted">{t("youSaid")}: “{transcript}”</p>
            <div className="mt-2 flex flex-col items-start gap-2">
              <GuideLine id="pick_option" speak={false} big onRepeat={() => { hush(); promptThenListen(VOICE.pickOption.clip); }} />
              {aiSource ? <SourceChip source={aiSource} /> : <SourceChip source="device" />}
            </div>
            <ul className="mt-5">
              {options.map((o, i) => (
                <motion.li key={o} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                  <button onClick={() => pick(o)} className="flex min-h-[84px] w-full items-center gap-4 border-t border-line py-3 text-left hover:bg-sand/60" data-testid="option">
                    <Pill size={28} strokeWidth={1.7} className="shrink-0 text-muted" aria-hidden />
                    <span className="flex-1">
                      <span className="block text-[25px] font-bold leading-tight text-ink [overflow-wrap:anywhere]" translate="no">{o}</span>
                      {lang === "hi" && !regionalActive && <span className="block text-[19px] text-muted" lang="hi" translate="no">{toDevanagari(o)}</span>}
                      {regionalActive && isRegional(uiLang) && <span className="block text-[19px] text-muted" lang={uiLang} translate="no" data-testid="option-translit">{transliterateName(o, uiLang)}</span>}
                    </span>
                    <ChevronRight className="shrink-0 text-muted" aria-hidden />
                  </button>
                </motion.li>
              ))}
            </ul>
            {listening && <p className="mb-3 text-center text-[20px] font-semibold text-ink" data-testid="pick-listening">{t("listening")}</p>}
            <div className="grid gap-3 border-t border-line pt-4">
              <Button variant="secondary" icon={<RotateCcw size={20} />} onClick={() => { setStep("listen"); promptThenListen(VOICE.askName.clip); }}>{t("sayAgain")}</Button>
            </div>
            <h2 className="mt-6 text-center text-[21px] font-bold text-ink" translate="no" data-testid="none-question">{HELP.noneQ[gl]}</h2>
            <div className="mt-3">
              <NoneChoices lang={gl} onPhoto={() => { hush(); stopClip(); go({ name: "photo", prefill: { name: "" }, camera: true }); }} onType={() => { hush(); stopClip(); go({ name: "type", prefill: { name: "" }, focusBatch: true }); }} />
            </div>
          </motion.div>
        )}

        {step === "batch" && (
          <motion.div key="batch" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className={cx("flex items-center gap-3 border-y border-line py-4", !name && "hidden")}>
              <span className="min-w-0 flex-1">
                <span className="block text-[18px] text-muted">{t("understood")}</span>
                <span className="block text-[26px] font-bold leading-tight [overflow-wrap:anywhere]">{name}</span>
              </span>
              <button className="min-h-12 shrink-0 rounded-full border-[1.5px] border-edge px-4 text-[18px] font-semibold text-ink hover:bg-sand" onClick={() => setStep("pick")}>{lang === "hi" ? "बदलें" : "Change"}</button>
            </div>
            <GuideLine id="ask_batch" speak={false} big onRepeat={() => batchCtl.current?.promptThenListen(say(VOICE.askBatch.clip))} className="mt-5" />
            <form className="mt-4" onSubmit={(e) => { e.preventDefault(); runCheck({ name, batch, ...spoken() }); }}>
              <Field label={t("batchNo")} hint={t("batchHint")}>
                <div className="flex gap-2">
                  <input value={batch} onChange={(e) => setBatch(e.target.value.toUpperCase())} className={cx(inputCls, "num min-w-0 !text-[28px] font-bold")} placeholder="B.No." autoCapitalize="characters" autoComplete="off" data-testid="batch-input" />
                  <button
                    type="button"
                    aria-label={t("tapOrHold")}
                    aria-pressed={batchListening}
                    data-testid="batch-mic"
                    onPointerDown={(e) => { if (e.pointerType === "mouse" && e.button !== 0) return; batchGesture.current?.down(batchListening); }}
                    onPointerUp={() => batchGesture.current?.up()}
                    onPointerLeave={() => batchGesture.current?.leave()}
                    onPointerCancel={() => batchGesture.current?.cancel()}
                    onClick={(e) => { if (e.detail === 0) void batchCtl.current?.tap(); }}
                    onContextMenu={(e) => e.preventDefault()}
                    style={NO_MENU}
                    className={cx("grid w-16 shrink-0 place-items-center rounded-2xl border-[1.5px]", batchListening ? "border-ink bg-ink text-white" : "border-edge text-ink")}
                  >
                    <Mic size={26} />
                  </button>
                  <button type="button" onClick={() => setKeypad(true)} aria-label={lang === "hi" ? "बड़े बटन वाला कीपैड" : "Big-button keypad"} className="grid w-16 shrink-0 place-items-center rounded-2xl border-[1.5px] border-edge text-ink" data-testid="keypad-open">
                    <Grid3x3 size={26} />
                  </button>
                </div>
              </Field>
              {batchHolding && <p className="mt-2 text-center text-[19px] font-semibold text-ink" data-testid="batch-hold-state">{t("recordingRelease")}</p>}
              <Button type="submit" full className="mt-5" icon={<Search size={22} />} disabled={!batch.trim()}>{t("check")}</Button>
              <div className="mt-3 grid gap-3">
                <Button type="button" variant="secondary" icon={<Grid3x3 size={22} />} onClick={() => help(missedBatch())} data-testid="cant-find-batch">{lang === "hi" ? "बैच नहीं मिल रहा" : "Can't find batch"}</Button>
                {/* Same path as before the UI fixes: check the medicine name alone, no batch. */}
                <Button type="button" variant="secondary" icon={<Search size={22} />} onClick={() => runCheck({ name, ...spoken() })} data-testid="check-without-batch">{lang === "hi" ? "बैच के बिना जाँचें" : "Check without batch"}</Button>
              </div>
              <Button type="button" variant="secondary" full className="mt-3" icon={<Camera size={22} />} onClick={() => go({ name: "photo", prefill: { name } })}>{t("photo")}</Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
      <BatchKeypad open={keypad} value={batch} onClose={() => setKeypad(false)} onDone={(v) => setBatch(v)} />
    </Page>
  );
}
