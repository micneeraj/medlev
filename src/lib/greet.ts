// The spoken welcome: when a language is chosen, and on the first tap of a new day
// (browsers block sound before a tap). `talking` makes the mic button glow.
import { useSyncExternalStore } from "react";
import { playClip } from "./audio";
import { isRegional, type AppLang } from "./i18n";
import { GUIDE } from "../content/guide";

const DAY_KEY = "ml-greeted";
const today = () => new Date().toDateString();
export const greetedToday = (): boolean => { try { return localStorage.getItem(DAY_KEY) === today(); } catch { return true; } };
export const markGreeted = () => { try { localStorage.setItem(DAY_KEY, today()); } catch { /* greets again */ } };

let talking = false;
let round = 0;
const listeners = new Set<() => void>();
const set = (v: boolean) => { talking = v; listeners.forEach((f) => f()); };

export function greet(lang: AppLang, muted: boolean): void {
  markGreeted();
  const mine = ++round;
  set(!muted);
  const regional = isRegional(lang) ? { texts: { welcome: GUIDE.welcome[lang] }, mode: "sarvam" as const } : undefined;
  void playClip("welcome", lang, "female", muted, regional).then(() => { if (mine === round) set(false); });
}

export const useGreeting = (): boolean =>
  useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => talking);
