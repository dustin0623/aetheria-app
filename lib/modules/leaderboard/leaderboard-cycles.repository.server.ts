/**
 * Only place that touches the leaderboard-cycles collection.
 */
import { connectDatabase } from "../../config/database";
import {
  LeaderboardCycleModel,
  type LeaderboardCycleDoc,
  type CyclePayoutEntry,
} from "./models.server";

/** Re-exported so callers never import the model file directly. */
export type { CyclePayoutEntry };

type InsertCycleInput = Omit<LeaderboardCycleDoc, "note"> & { note?: string };

/** Appends an audit row for a completed (or skipped) reward cycle. */
export async function insertCycle(input: InsertCycleInput): Promise<void> {
  await connectDatabase();
  await LeaderboardCycleModel.create(input);
}
