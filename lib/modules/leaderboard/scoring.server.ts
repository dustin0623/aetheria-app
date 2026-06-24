/**
 * Phase 12 — Leaderboard scoring queries.
 *
 * Top-N lookups for each category. Husbandry / Tide Strength / Vault
 * read directly from `players` (current snapshot). Raids aggregates
 * `battle_logs` over the cycle window so a hot week of raiding actually
 * wins the raid pool, rather than rewarding lifetime totals.
 */
import { connectDatabase } from "../../config/database";
import { BattleLogModel } from "../battle-logs/model.server";
import { PlayerModel } from "../players/model.server";
import { TOP_N, type RankedWallet } from "./logic";

const LIMIT = TOP_N * 2; // small over-fetch in case some rows have score 0

export async function topByEngineering(): Promise<RankedWallet[]> {
  await connectDatabase();
  const docs = await PlayerModel.find(
    { accessRevoked: { $ne: true } },
    { wallet: 1, engineering: 1, _id: 0 },
  )
    .sort({ engineering: -1 })
    .limit(LIMIT)
    .lean<{ wallet: string; engineering: number }[]>();
  return docs
    .filter((d) => (d.engineering ?? 0) > 0)
    .map((d) => ({ wallet: d.wallet, score: d.engineering }));
}

export async function topByCombat(): Promise<RankedWallet[]> {
  await connectDatabase();
  const docs = await PlayerModel.find(
    { accessRevoked: { $ne: true } },
    { wallet: 1, damage: 1, defense: 1, _id: 0 },
  ).lean<{ wallet: string; damage: number; defense: number }[]>();
  return docs
    .map((d) => ({
      wallet: d.wallet,
      score: (d.damage ?? 0) + (d.defense ?? 0),
    }))
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, LIMIT);
}

export async function topByStake(): Promise<RankedWallet[]> {
  await connectDatabase();
  const docs = await PlayerModel.find(
    { accessRevoked: { $ne: true }, hiveEngineStake: { $gt: 0 } },
    { wallet: 1, hiveEngineStake: 1, _id: 0 },
  )
    .sort({ hiveEngineStake: -1 })
    .limit(LIMIT)
    .lean<{ wallet: string; hiveEngineStake: number }[]>();
  return docs.map((d) => ({ wallet: d.wallet, score: d.hiveEngineStake }));
}

/**
 * Score = total PEARL stolen by an attacker in successful raids during
 * the cycle window. Dodged raids contribute 0.
 */
export async function topByRaidWins(
  cycleStart: number,
  cycleEnd: number,
): Promise<RankedWallet[]> {
  await connectDatabase();
  const rows = await BattleLogModel.aggregate<{
    _id: string;
    score: number;
  }>([
    {
      $match: {
        dodged: false,
        stolen: { $gt: 0 },
        serverTimestamp: { $gte: cycleStart, $lt: cycleEnd },
      },
    },
    {
      $group: { _id: "$attackerWallet", score: { $sum: "$stolen" } },
    },
    { $sort: { score: -1 } },
    { $limit: LIMIT },
  ]);
  return rows.map((r) => ({ wallet: r._id, score: r.score }));
}
