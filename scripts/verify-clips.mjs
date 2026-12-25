// Checks voice clips: (1) every clip for silence, truncation and loudness with ffmpeg;
// (2) with CLIP=a,b, transcribes those clips with Sarvam and compares with the script.
// Costs credits only for step 2 (about 0.5 credit per minute of audio).
import { readFileSync, readdirSync, mkdtempSync, createReadStream } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SarvamAIClient } from "sarvamai";
import { CLIPS } from "../src/content/messages.ts";
import { sarvamKey } from "./sarvam-key.mjs";

const LANGS = ["hi", "en", "pa", "gu", "mr", "kn", "ta"];
const script = (l, c) => l === "hi" || l === "en"
  ? CLIPS.find((x) => x.clip === c)?.text[l]
  : JSON.parse(readFileSync(`public/i18n/${l}.json`, "utf8")).clips[c];

function levels(f) {
  const out = spawnSync("ffmpeg", ["-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const [h, m, s] = /Duration: (\d+):(\d+):([\d.]+)/.exec(out).slice(1).map(Number);
  return { dur: h * 3600 + m * 60 + s, mean: Number(/mean_volume: (-?[\d.]+)/.exec(out)[1]) };
}

const all = LANGS.flatMap((l) => readdirSync(`public/audio/${l}`).filter((f) => f.endsWith(".mp3")).map((f) => ({ l, c: f.slice(0, -4), ...levels(`public/audio/${l}/${f}`) })));
const means = all.map((a) => a.mean).sort((a, b) => a - b);
const median = means[means.length >> 1];
let bad = 0;
for (const a of all) {
  const perChar = a.dur / (script(a.l, a.c)?.length || 1);
  const why = [a.dur < 0.8 && "too short", a.mean < -45 && "silent", a.mean - median > 6 && "too loud", median - a.mean > 8 && "too quiet", perChar < 0.03 && "likely cut off"].filter(Boolean);
  if (why.length && a.c !== "grey_company") { bad++; console.log(`${a.l}/${a.c}: ${why} (${a.dur}s, ${a.mean} dB)`); }
}
console.log(`${all.length} clips, median ${median} dB, range ${means[0]} to ${means.at(-1)} dB, ${bad} problem(s)`);

const want = process.env.CLIP?.split(",");
if (want) {
  const client = new SarvamAIClient({ apiSubscriptionKey: sarvamKey() });
  const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
  const similarity = (a, b) => {
    let row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return 1 - row[b.length] / Math.max(a.length, b.length, 1);
  };
  let seconds = 0;
  for (const l of LANGS) for (const c of want) {
    const dir = mkdtempSync(join(tmpdir(), "clip-"));
    spawnSync("ffmpeg", ["-loglevel", "error", "-i", `public/audio/${l}/${c}.mp3`, "-f", "segment", "-segment_time", "28", "-ar", "16000", "-ac", "1", join(dir, "%02d.wav")]);
    let heard = "";
    for (const part of readdirSync(dir).sort()) {
      seconds += levels(join(dir, part)).dur;
      const r = await client.speechToText.transcribe({ file: createReadStream(join(dir, part)), model: "saaras:v3", language_code: `${l}-IN` });
      heard += " " + r.transcript;
    }
    console.log(`${l}/${c} match ${(100 * similarity(norm(script(l, c)), norm(heard))).toFixed(0)}%\n   ${heard.trim()}`);
  }
  console.log(`transcribed ${Math.round(seconds)}s of audio`);
}
