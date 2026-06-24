/**
 * Only place that touches the quest-log collection.
 */
import { connectDatabase } from "../../config/database";
import type { QuestType } from "../quest-log/loot";
import type { RelicMap } from "../active-quests/logic";
import { QuestLogModel } from "./model.server";

export async function insertQuestLog(doc: {
  wallet: string;
  username: string;
  action: "start" | "collect";
  request_id: string;
  quest_type: QuestType;
  tier: number;
  name: string;
  board_date: string;
  started_at?: number;
  base_roll?: number;
  effective_roll?: number;
  draw_count?: number;
  rewards?: RelicMap;
  xp?: number;
  seed?: string;
  pearl_paid?: number;
  time: Date;
}): Promise<void> {
  await connectDatabase();
  await QuestLogModel.create(doc).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });
}
