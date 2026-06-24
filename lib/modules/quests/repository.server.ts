/**
 * Only place that touches the quest collections:
 *   quest-templates, quest-board, active-quests, quest-log, relics.
 */
import mongoose from "mongoose";

import { connectDatabase } from "../../config/database";
import type { QuestType, Rarity } from "../quest-log/loot";
import type { RelicMap } from "../active-quests/logic";
import {
  ActiveQuestModel,
  QuestBoardModel,
  QuestLogModel,
  QuestTemplateModel,
  RelicModel,
  type ActiveQuestDoc,
  type BoardSlot,
  type QuestBoardDoc,
  type QuestTemplateDoc,
} from "./models.server";

// ── QuestTemplate ──────────────────────────────────────────────────────────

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

// ── QuestBoard ─────────────────────────────────────────────────────────────

export async function findBoardByDate(
  date: string,
): Promise<QuestBoardDoc | null> {
  await connectDatabase();
  return QuestBoardModel.findOne({ date }).lean<QuestBoardDoc>();
}

export async function createBoard(doc: {
  date: string;
  slots: BoardSlot[];
  seed: string;
}): Promise<void> {
  await connectDatabase();
  await QuestBoardModel.create(doc);
}

// ── ActiveQuest ────────────────────────────────────────────────────────────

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

// ── QuestLog ───────────────────────────────────────────────────────────────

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

// ── Relic ──────────────────────────────────────────────────────────────────

export async function upsertRelicCredit(input: {
  wallet: string;
  username: string;
  relicType: string;
  amount: number;
}): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet: input.wallet, type: input.relicType },
    {
      $setOnInsert: {
        wallet: input.wallet,
        username: input.username,
        version: 1,
      },
      $inc: { amount: input.amount },
    },
    { upsert: true },
  );
}

export async function debitRelicForForge(input: {
  wallet: string;
  relicType: string;
  amount: number;
}): Promise<{
  amount: number;
  market: { listed: boolean; amount: number };
} | null> {
  await connectDatabase();
  return RelicModel.findOneAndUpdate(
    {
      wallet: input.wallet,
      type: input.relicType,
      amount: { $gte: input.amount },
    },
    { $inc: { amount: -input.amount, version: 1 } },
    { new: true },
  ).lean<{ amount: number; market: { listed: boolean; amount: number } }>();
}

export async function findRelicBalance(
  wallet: string,
  relicType: string,
): Promise<{ amount: number } | null> {
  await connectDatabase();
  return RelicModel.findOne({ wallet, type: relicType })
    .select({ amount: 1 })
    .lean<{ amount: number }>();
}

export async function snapRelicMarketAmount(
  wallet: string,
  relicType: string,
  amount: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type: relicType },
    { $set: { "market.amount": amount } },
  );
}

/** Stacked listing helpers (relic side of marketplace events). */
export async function findRelicStack(
  wallet: string,
  type: string,
): Promise<{
  amount: number;
  market: { listed: boolean; price: number; amount: number };
} | null> {
  await connectDatabase();
  return RelicModel.findOne({ wallet, type }).lean<{
    amount: number;
    market: { listed: boolean; price: number; amount: number };
  }>();
}

export async function updateRelicStack(
  wallet: string,
  type: string,
  update: Record<string, unknown>,
): Promise<{ amount: number; market: { amount: number } } | null> {
  await connectDatabase();
  return RelicModel.findOneAndUpdate({ wallet, type }, update, {
    new: true,
  }).lean<{ amount: number; market: { amount: number } }>();
}

export async function upsertRelicBuyerStack(
  wallet: string,
  type: string,
  qty: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type },
    {
      $setOnInsert: {
        wallet,
        username: wallet,
        type,
        market: {
          listed: false,
          amount: 0,
          price: 0,
          seller: null,
          created: 0,
          sold: 0,
        },
      },
      $inc: { amount: qty, version: 1 },
    },
    { upsert: true },
  );
}

export async function debitRelicStack(
  wallet: string,
  type: string,
  qty: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne({ wallet, type }, { $inc: { amount: -qty, version: 1 } });
}

export async function restoreRelicStack(
  wallet: string,
  type: string,
  qty: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type },
    { $inc: { amount: qty, "market.amount": qty, version: 1 } },
  );
}

export async function clearRelicListing(
  wallet: string,
  type: string,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type },
    {
      $set: {
        "market.listed": false,
        "market.amount": 0,
        "market.price": 0,
        "market.seller": null,
        "market.created": 0,
      },
    },
  );
}

export async function setRelicListing(
  wallet: string,
  type: string,
  unitPrice: number,
  targetAmount: number,
  now: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type },
    {
      $set: {
        "market.listed": true,
        "market.amount": targetAmount,
        "market.price": unitPrice,
        "market.seller": wallet,
        "market.created": now,
      },
      $inc: { version: 1 },
    },
  );
}

export async function delistRelicStack(
  wallet: string,
  type: string,
): Promise<{ listed: boolean } | null> {
  await connectDatabase();
  return RelicModel.findOneAndUpdate(
    { wallet, type, "market.listed": true },
    {
      $set: {
        "market.listed": false,
        "market.amount": 0,
        "market.price": 0,
        "market.seller": null,
        "market.created": 0,
      },
      $inc: { version: 1 },
    },
    { new: true },
  ).lean<{ listed: boolean }>();
}
