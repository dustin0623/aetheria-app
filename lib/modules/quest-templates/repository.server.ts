/**
 * Only place that touches the quest-templates collection.
 */
import mongoose from "mongoose";

import { connectDatabase } from "../../config/database";
import type { QuestType } from "../quest-log/loot";
import { QuestTemplateModel, type QuestTemplateDoc } from "./model.server";

export async function countQuestTemplates(): Promise<number> {
  await connectDatabase();
  return QuestTemplateModel.estimatedDocumentCount();
}

export async function findQuestTemplateById(
  id: mongoose.Types.ObjectId,
): Promise<QuestTemplateDoc | null> {
  await connectDatabase();
  return QuestTemplateModel.findOne({ _id: id }).lean<QuestTemplateDoc>();
}

export async function findQuestTemplatesByTypeAndTier(
  quest_type: QuestType,
  tier: number,
): Promise<Array<{ _id: mongoose.Types.ObjectId }>> {
  await connectDatabase();
  return QuestTemplateModel.find({ quest_type, tier })
    .select({ _id: 1 })
    .lean<Array<{ _id: mongoose.Types.ObjectId }>>();
}

export async function upsertQuestTemplates(
  ops: Array<{
    updateOne: {
      filter: { name: string };
      update: {
        $set: Record<string, unknown>;
        $setOnInsert: { name: string };
      };
      upsert: true;
    };
  }>,
): Promise<{ upserted: number }> {
  await connectDatabase();
  const res = await QuestTemplateModel.bulkWrite(ops, { ordered: false });
  return {
    upserted:
      (res.upsertedCount ?? 0) +
      (res.modifiedCount ?? 0) +
      (res.matchedCount ?? 0),
  };
}
