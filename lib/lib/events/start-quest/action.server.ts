/**
 * Event: start-quest (Phase 9)
 *
 * Validates the daily quest board, level + stat gates, and PEARL payment;
 * snapshots the player's equipped gear into the active-quests row so
 * collect-quest is reproducible even if the player swaps loadouts later.
 *
 * PEARL is burned atomically from `players.scrap` with a `$gte` guard so
 * concurrent quest starts cannot overspend. The mining-decay clock is
 * reset on start, mirroring TerraCore parity.
 */
import mongoose from "mongoose";

import { connectDatabase } from "../../config/database";
import { PlayerModel } from "../../modules/players/model.server";
import {
  ensureBoardForToday,
  todayUtcDate,
} from "../../modules/quests/board.server";
import {
  EMPTY_RELICS,
  ITEM_ONLY_STATS,
  QUEST_TYPE_MAP,
  TIER_BASE_COST,
  TIER_BASE_ROLLS,
  TIER_DURATION_HOURS,
  TIER_LEVEL_REQ,
  getItemAttributeBonus,
  tierStatReq,
} from "../../modules/quests/logic";
import type { QuestType, Rarity } from "../../modules/quests/loot";
import {
  ActiveQuestModel,
  QuestLogModel,
  QuestTemplateModel,
} from "../../modules/quests/models.server";
import { seedQuestTemplates } from "../../modules/quests/seed.server";

export interface StartQuestInput {
  requestId: string;
  wallet: string;
  questType: QuestType;
  tier: number;
}

export type StartQuestResult =
  | {
      status: "ok";
      questId: string;
      tier: number;
      questType: QuestType;
      completes_at: number;
      pearl_paid: number;
      newScrap: number;
      template: { name: string; image_url: string };
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-input" }
  | { status: "no-board-slot" }
  | { status: "level-too-low"; required: number; have: number }
  | { status: "stat-too-low"; stat: string; required: number; have: number }
  | { status: "missing-item"; slot: string }
  | { status: "already-started"; questId: string }
  | { status: "insufficient-balance"; required: number; have: number };

export async function execute(rawInput: unknown): Promise<StartQuestResult> {
  const input = rawInput as StartQuestInput;
  const mapping = QUEST_TYPE_MAP[input.questType];
  if (!mapping || !TIER_BASE_COST[input.tier]) {
    return { status: "invalid-input" };
  }
  void EMPTY_RELICS; // referenced for type stability across phases

  await connectDatabase();

  // Lazy-seed template pool once so board can populate on first run.
  const templateCount = await QuestTemplateModel.estimatedDocumentCount();
  if (templateCount === 0) await seedQuestTemplates();

  const board = await ensureBoardForToday();
  const slot = (
    await import("../../modules/quests/models.server")
  ).QuestBoardModel
    ? await (
        await import("../../modules/quests/models.server")
      ).QuestBoardModel.findOne({ date: board.date }).lean()
    : null;
  const boardSlot = slot?.slots.find(
    (s) => s.quest_type === input.questType && s.tier === input.tier,
  );
  if (!boardSlot) return { status: "no-board-slot" };

  const template = await QuestTemplateModel.findOne({
    _id: boardSlot.template_id,
  }).lean();
  if (!template) return { status: "no-board-slot" };

  const player = await PlayerModel.findOne({ wallet: input.wallet }).lean();
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  // Level gate.
  const levelReq = TIER_LEVEL_REQ[input.tier];
  const playerLevel = player.level ?? 1;
  if (playerLevel < levelReq) {
    return { status: "level-too-low", required: levelReq, have: playerLevel };
  }

  // Effective primary stat = base (non-item-only) + summed equipped attrs.
  const stats = player.stats ?? {};
  const items = (player.items ?? {}) as Record<
    string,
    { attributes?: Record<string, number>; rarity?: Rarity; level?: number; item_number?: number } | undefined
  >;
  const itemBonus = getItemAttributeBonus(items, input.questType);
  const basePrimary = ITEM_ONLY_STATS.has(mapping.primary)
    ? 0
    : ((stats as unknown as Record<string, number>)[mapping.primary] ?? 0);
  const effectivePrimary = basePrimary + itemBonus;
  const statReq = tierStatReq(input.tier, mapping.primary);
  if (effectivePrimary < statReq) {
    return {
      status: "stat-too-low",
      stat: mapping.primary,
      required: statReq,
      have: effectivePrimary,
    };
  }

  // Tier 3+ requires equipped item in mapped slot.
  if (input.tier >= 3) {
    const equipped = items[mapping.item];
    if (!equipped?.item_number) {
      return { status: "missing-item", slot: mapping.item };
    }
  }

  // PEARL cost — no oracle multiplier yet (Phase 12 will add it).
  const expectedCost = TIER_BASE_COST[input.tier];
  if ((player.scrap ?? 0) < expectedCost) {
    return {
      status: "insufficient-balance",
      required: expectedCost,
      have: player.scrap ?? 0,
    };
  }

  // Snapshot equipped item for collect-quest math.
  const equippedItem = items[mapping.item];
  const equippedItemRarity = equippedItem?.rarity ?? null;
  const equippedItemLevel = equippedItem?.level ?? 1;
  const itemAttributeValue =
    equippedItem?.attributes?.[mapping.primary] ?? 0;
  const secondaryStatValue = mapping.secondary
    ? ((stats as unknown as Record<string, number>)[mapping.secondary] ?? 0)
    : null;

  // Slot lock check (one (type,tier) per day per wallet).
  const existing = await ActiveQuestModel.findOne({
    wallet: input.wallet,
    board_date: board.date,
    quest_type: input.questType,
    tier: input.tier,
  })
    .select({ _id: 1 })
    .lean();
  if (existing) {
    return {
      status: "already-started",
      questId: String(existing._id),
    };
  }

  const now = Date.now();
  const completesAt = now + TIER_DURATION_HOURS[input.tier] * 3600000;
  const expiresAt = completesAt + 30 * 24 * 3600000;

  // Atomic PEARL debit guarded by balance.
  const debited = await PlayerModel.findOneAndUpdate(
    { wallet: input.wallet, scrap: { $gte: expectedCost } },
    {
      $inc: { scrap: -expectedCost, version: 1 },
      $set: { last_upgrade_time: now },
    },
    { new: true },
  ).lean<{ scrap: number }>();
  if (!debited) {
    return {
      status: "insufficient-balance",
      required: expectedCost,
      have: player.scrap ?? 0,
    };
  }

  const questId = new mongoose.Types.ObjectId();
  try {
    await ActiveQuestModel.create({
      _id: questId,
      wallet: input.wallet,
      username: player.username,
      template_id: template._id,
      board_date: board.date,
      quest_type: input.questType,
      tier: input.tier,
      name: template.name,
      image_url: template.image_url,
      primary_stat: mapping.primary,
      secondary_stat: mapping.secondary,
      required_item_type: mapping.item,
      equipped_item_rarity: equippedItemRarity,
      equipped_item_level: equippedItemLevel,
      item_attribute_value: itemAttributeValue,
      effective_primary_stat: effectivePrimary,
      secondary_stat_value: secondaryStatValue,
      base_rolls: TIER_BASE_ROLLS[input.tier],
      pearl_paid: expectedCost,
      multiplier_applied: 1,
      started_at: now,
      completes_at: completesAt,
      expires_at: expiresAt,
      collected: false,
      request_id: input.requestId,
    });
  } catch (err: unknown) {
    // Refund on race-loss (duplicate index hit by concurrent start).
    if ((err as { code?: number })?.code === 11000) {
      await PlayerModel.updateOne(
        { wallet: input.wallet },
        { $inc: { scrap: expectedCost, version: 1 } },
      );
      const winner = await ActiveQuestModel.findOne({
        wallet: input.wallet,
        board_date: board.date,
        quest_type: input.questType,
        tier: input.tier,
      })
        .select({ _id: 1 })
        .lean();
      return {
        status: "already-started",
        questId: String(winner?._id ?? questId),
      };
    }
    throw err;
  }

  await QuestLogModel.create({
    wallet: input.wallet,
    username: player.username,
    action: "start",
    request_id: input.requestId,
    quest_type: input.questType,
    tier: input.tier,
    name: template.name,
    board_date: board.date,
    started_at: now,
    pearl_paid: expectedCost,
    time: new Date(),
  }).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });

  todayUtcDate(); // keep import alive for type-narrowing helper

  return {
    status: "ok",
    questId: String(questId),
    tier: input.tier,
    questType: input.questType,
    completes_at: completesAt,
    pearl_paid: expectedCost,
    newScrap: debited.scrap,
    template: { name: template.name, image_url: template.image_url },
  };
}
