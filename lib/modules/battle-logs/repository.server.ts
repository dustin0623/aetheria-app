/**
 * Only place that touches the battle_logs collection.
 */
import { connectDatabase } from "../../config/database";
import { BattleLogModel, type BattleLogDoc } from "./model.server";

type InsertBattleLogInput = Omit<
  BattleLogDoc,
  "createdAt" | "updatedAt"
>;

/** Appends an immutable raid-resolution audit row (one per requestId). */
export async function insertBattleLog(
  input: InsertBattleLogInput,
): Promise<void> {
  await connectDatabase();
  await BattleLogModel.create(input);
}

export interface AttackerStolenScore {
  wallet: string;
  score: number;
}

/**
 * Aggregates total PEARL stolen per attacker across successful raids in the
 * cycle window. Dodged raids contribute 0. Returns up to `limit` rows sorted
 * by score descending.
 */
export async function sumStolenByAttacker(
  cycleStart: number,
  cycleEnd: number,
  limit: number,
): Promise<AttackerStolenScore[]> {
  await connectDatabase();
  const rows = await BattleLogModel.aggregate<{ _id: string; score: number }>([
    {
      $match: {
        dodged: false,
        stolen: { $gt: 0 },
        serverTimestamp: { $gte: cycleStart, $lt: cycleEnd },
      },
    },
    { $group: { _id: "$attackerWallet", score: { $sum: "$stolen" } } },
    { $sort: { score: -1 } },
    { $limit: limit },
  ]);
  return rows.map((r) => ({ wallet: r._id, score: r.score }));
}
