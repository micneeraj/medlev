// The Medlev Sarvam key comes from .env.local ONLY. A SARVAM_API_KEY already set in the
// computer's environment belongs to another project and is deliberately ignored.
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

export function sarvamKey(file = new URL("../.env.local", import.meta.url)) {
  let key = "";
  try { key = (parseEnv(readFileSync(file, "utf8")).SARVAM_API_KEY ?? "").trim(); } catch { /* no file */ }
  if (!key) { console.error("Add SARVAM_API_KEY to .env.local"); process.exit(1); }
  return key;
}
