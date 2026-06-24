/**
 * Only place that touches the active-quests collection.
 */
import mongoose from "mongoose";

import { connectDatabase } from "../../config/database";
import type { QuestType } from "../quest-log/loot";
import { ActiveQuestModel, type ActiveQuestDoc } from "./model.server";

export async function findActiveQuest(
  id: mongoose.Types.ObjectId,
  wallet: string,
): Promise<ActiveQuestDoc | null> {
  await connectDatabase();
  return ActiveQuestModel.findOne({ _id: id, wallet }).lean<ActiveQuestDoc>();
}

export async function findActiveQuestBySlot(input: {
  wallet: string;
  board_date: string;
  quest_type: QuestType;
  tier: number;
}): Promise<{ _id: mongoose.Types.ObjectId } | null> {
  await connectDatabase();
  return ActiveQuestModel.findOne({
    wallet: input.wallet,
    board_date: input.board_date,
    quest_type: input.quest_type,
    tier: input.tier,
  })
    .select({ _id: 1 })
    .lean<{ _id: mongoose.Types.ObjectId }>();
}

export async function markQuestCollected(
  id: mongoose.Types.ObjectId,
  wallet: string,
  now: number,
): Promise<ActiveQuestDoc | null> {
  await connectDatabase();
  return ActiveQuestModel.findOneAndUpdate(
    { _id: id, wallet, collected: false },
    { $set: { collected: true, collected_at: now } },
    { new: true },
  ).lean<ActiveQuestDoc>();
}

export async function createActiveQuest(
  doc: Omit<ActiveQuestDoc, "createdAt" | "updatedAt">,
): Promise<void> {
  await connectDatabase();
  await ActiveQuestModel.create(doc);
}
