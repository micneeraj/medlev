// Sarvam voice through the medlev-voice Worker. The Sarvam key is never in the app.
// Switched on only when the build says so (VITE_SARVAM_VOICE=1), otherwise the app behaves as before.
// The audio and the words are sent once and never logged or stored by Medlev.
import { getToken } from "firebase/app-check";
import { appCheck } from "./firebase";
import { stopClip } from "./audio";
import { within } from "./settle";
import type { AppLang } from "./i18n";

const URL_BASE = "https://medlev-voice.micneeraj.workers.dev";
export const SARVAM_FLAG = import.meta.env.VITE_SARVAM_VOICE === "1";
/** Offline, the phone's own voice tools are used as before. */
export const sarvamOn = (): boolean => SARVAM_FLAG && navigator.onLine;

async function post(path: string, body: BodyInit, type: string): Promise<Record<string, string>> {
  if (!appCheck) throw new Error("voice-unavailable");
  const { token } = await within(getToken(appCheck), 8000);
  const res = await fetch(URL_BASE + path, { method: "POST", body, headers: { "Content-Type": type, "X-Firebase-AppCheck": token }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) {
    // Our own daily ceiling, or the speech service out of credits: say so and offer typing.
    const why = (await res.json().catch(() => ({}))) as { error?: string; status?: number };
    throw new Error(why.error === "daily-limit" || [402, 403, 429].includes(why.status ?? 0) ? "voice-limit" : "voice-unavailable");
  }
  return res.json();
}

export async function sarvamTranscribe(clip: Blob, lang: AppLang): Promise<string> {
  return ((await post(`/stt?lang=${lang}`, clip, clip.type || "audio/webm")).transcript ?? "").trim();
}

let playing: HTMLAudioElement | null = null;
export function stopReadback() { playing?.pause(); playing = null; }

/** Reads the batch back aloud. The same characters are on screen, so a failure is silent. */
export async function readBack(batch: string, lang: AppLang, live: () => boolean): Promise<void> {
  try {
    const { audio } = await post(`/readback?lang=${lang}`, JSON.stringify({ batch }), "application/json");
    if (!audio || !live()) return;
    stopClip();
    stopReadback();
    playing = new Audio(`data:audio/mp3;base64,${audio}`);
    await playing.play();
  } catch { /* text only */ }
}
