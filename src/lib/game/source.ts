/**
 * Data source boundary — the ONE place to swap when the real API lands.
 *
 * Today it reads/writes the diver + game log from localStorage (per wallet),
 * seeding from the auth profile on first load. To move to the standalone API
 * later, replace the bodies of `loadDiver` / `saveDiver` / `loadLog` /
 * `saveLog` with `fetch()` calls — every consumer (hooks, pages) stays
 * unchanged because they already speak `RawDiver` / `GameLogEntry`.
 */
import type { AuthProfile } from "@/components/providers/auth-provider";
import { buildInitialRaw } from "./derive";
import type { GameLogEntry, RawDiver } from "./types";

const DIVER_KEY = "aetheria.diver.v3";
const LOG_KEY = "aetheria.gamelog.v3";

const hasWindow = () => typeof window !== "undefined";
const keyFor = (base: string, wallet: string) => `${base}.${wallet}`;

export function loadDiver(wallet: string, profile: AuthProfile | null): RawDiver {
  const fresh = buildInitialRaw(profile);
  if (!hasWindow()) return fresh;
  try {
    const raw = window.localStorage.getItem(keyFor(DIVER_KEY, wallet));
    if (!raw) {
      window.localStorage.setItem(keyFor(DIVER_KEY, wallet), JSON.stringify(fresh));
      return fresh;
    }
    return { ...fresh, ...(JSON.parse(raw) as RawDiver) };
  } catch {
    return fresh;
  }
}

export function saveDiver(diver: RawDiver): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.setItem(keyFor(DIVER_KEY, diver.wallet), JSON.stringify(diver));
  } catch {
    /* ignore quota / serialization errors */
  }
}

export function loadLog(wallet: string): GameLogEntry[] {
  if (!hasWindow()) return [];
  try {
    const raw = window.localStorage.getItem(keyFor(LOG_KEY, wallet));
    return raw ? (JSON.parse(raw) as GameLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLog(wallet: string, log: GameLogEntry[]): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.setItem(keyFor(LOG_KEY, wallet), JSON.stringify(log.slice(0, 100)));
  } catch {
    /* ignore */
  }
}