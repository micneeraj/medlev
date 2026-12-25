// medlev-voice: holds the Sarvam key so the browser never sees it.
// Two jobs only: write down a short recording, and read a batch number back.
// It never decides a result, never speaks free text, and keeps no audio or words.
import { DurableObject } from "cloudflare:workers";
import { readbackText } from "./readback.js";

const SITE = "https://medlev.web.app";
const PROJECT = "368526048785";
const APP_ID = "1:368526048785:web:1f01304ded69aabd11fbb0";
const DAILY_CAP = 300;
const MAX_AUDIO = 1_500_000;
export const LANGS = { hi: "hi-IN", en: "en-IN", pa: "pa-IN", gu: "gu-IN", mr: "mr-IN", kn: "kn-IN", ta: "ta-IN" };
const SPEAKERS = { hi: "ritu_hi_customer_warm", en: "neha_en_customer", pa: "harpreet_pa_narration", gu: "pooja_gu_customer", mr: "ishita_mr_conversational", kn: "chaitra_kn_conversation", ta: "aravind_ta_ads" };

export class DailyCap extends DurableObject {
  async take() {
    const day = new Date().toISOString().slice(0, 10);
    const now = (await this.ctx.storage.get("n")) ?? { day, n: 0 };
    const n = now.day === day ? now.n + 1 : 1;
    await this.ctx.storage.put("n", { day, n });
    return n <= DAILY_CAP;
  }
}

const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const json64 = (s) => JSON.parse(new TextDecoder().decode(b64(s)));
let keys = null;

/** Firebase App Check: proves the call comes from the Medlev web app (an Origin header alone can be faked). */
async function fromMedlev(token) {
  try {
    const [h, p, sig] = token.split(".");
    const head = json64(h);
    const claims = json64(p);
    if (head.alg !== "RS256") return false;
    if (!keys?.some((k) => k.kid === head.kid)) keys = (await (await fetch("https://firebaseappcheck.googleapis.com/v1/jwks")).json()).keys;
    const jwk = keys.find((k) => k.kid === head.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(sig), new TextEncoder().encode(`${h}.${p}`));
    return ok && claims.iss === `https://firebaseappcheck.googleapis.com/${PROJECT}` && claims.aud.includes(`projects/${PROJECT}`) && claims.sub === APP_ID && claims.exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

const cors = {
  "Access-Control-Allow-Origin": SITE,
  "Access-Control-Allow-Methods": "POST",
  "Access-Control-Allow-Headers": "Content-Type, X-Firebase-AppCheck",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
};
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default {
  async fetch(req, env) {
    if (req.headers.get("Origin") !== SITE) return reply(403, { error: "origin" });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(req.url);
    const lang = url.searchParams.get("lang");
    if (req.method !== "POST" || !LANGS[lang] || !["/stt", "/readback"].includes(url.pathname)) return reply(404, { error: "not-found" });
    const ip = req.headers.get("CF-Connecting-IP") ?? "unknown";
    if (!(await env.LIMIT.limit({ key: ip })).success) return reply(429, { error: "slow-down" });
    if (!(await fromMedlev(req.headers.get("X-Firebase-AppCheck") ?? ""))) return reply(401, { error: "app-check" });

    const auth = { "api-subscription-key": env.SARVAM_API_KEY };
    let call;
    if (url.pathname === "/stt") {
      const audio = await req.arrayBuffer();
      const type = (req.headers.get("Content-Type") ?? "").split(";")[0];
      if (!type.startsWith("audio/") || audio.byteLength < 800 || audio.byteLength > MAX_AUDIO) return reply(400, { error: "audio" });
      const form = new FormData();
      form.append("file", new File([audio], `clip.${type.split("/")[1].replace("x-", "")}`, { type }));
      form.append("model", "saaras:v3");
      form.append("mode", "transcribe");
      form.append("language_code", LANGS[lang]);
      call = () => fetch("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: auth, body: form });
    } else {
      const { batch } = await req.json().catch(() => ({}));
      const text = readbackText(lang, batch);
      if (!text) return reply(400, { error: "batch" });
      call = () => fetch("https://api.sarvam.ai/text-to-speech", {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ text, target_language_code: LANGS[lang], model: "bulbul:v4-flash", speaker: SPEAKERS[lang], pace: 0.85, output_audio_codec: "mp3" }),
      });
    }
    if (!(await env.CAP.get(env.CAP.idFromName("all")).take())) return reply(429, { error: "daily-limit" });
    const res = await call();
    // Never pass Sarvam's error text on: the app only needs to know it must fall back to typing.
    if (!res.ok) return reply(502, { error: "sarvam", status: res.status });
    const data = await res.json();
    return url.pathname === "/stt" ? reply(200, { transcript: data.transcript ?? "" }) : reply(200, { audio: (data.audios ?? []).join("") });
  },
};
