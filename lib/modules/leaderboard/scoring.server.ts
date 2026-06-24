/**
 * Phase 12 — Leaderboard scoring queries.
 *
 * Thin orchestration over the per-collection repositories. Top-N lookups for
 * each category: Husbandry / Tide Strength / Vault read the current `players`
 * snapshot; Raids aggregates `battle_logs` over the cycle window so a hot week
 * of raiding wins the raid pool rather than rewarding lifetime totals.
 */
import { sumStolenByAttacker } from "../battle-logs/repository.server";
import {
  topWalletsByCombat,
  topWalletsByEngineering,
  topWalletsByStake,
} from "../players/repository.server";
import { TOP_N, type RankedWallet } from "./logic";

const LIMIT = TOP_N * 2; // small over-fetch in case some rows have score 0

export async function topByEngineering(): Promise<RankedWallet[]> {
  return topWalletsByEngineering(LIMIT);
}

export async function topByCombat(): Promise<RankedWallet[]> {
  return topWalletsByCombat(LIMIT);
}

export async function topByStake(): Promise<RankedWallet[]> {
  return topWalletsByStake(LIMIT);
}

/**
 * Score = total PEARL stolen by an attacker in successful raids during
 * the cycle window. Dodged raids contribute 0.
 */
export async function topByRaidWins(
  cycleStart: number,
  cycleEnd: number,
): Promise<RankedWallet[]> {
  return sumStolenByAttacker(cycleStart, cycleEnd, LIMIT);
}
