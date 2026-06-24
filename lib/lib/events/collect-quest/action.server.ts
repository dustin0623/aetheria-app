/**
 * Event: collect-quest (Phase 9)
 *
 * Resolves a completed active-quest into relic rewards using a
 * deterministic seed = `requestId@nonce`. Rolls draws, applies the
 * jackpot + low-tier collapse + investment-factor anti-farm Levers,
 * issues fractional relic balances, awards XP, and marks the quest
 * collected. All Mongo writes are guarded so a duplicate request id
 * is a no-op (idempotency comes from the dispatcher's event log).
 */
import mongoose from "mongoose";
import seedrandom from "seedrandom";

import { connectDatabase } from "../../config/database";
import { PlayerModel } from "../../modules/players/model.server";
import {
  DEFAULT_INVESTMENT,
  JACKPOT_CHANCE,
  RARITY_BUMP,
  computeDrawCount,
  computeEffectiveRoll,
  computeInvestmentFactor,
  drawAmount,
  getAffinityBonus,
  getLootTable,
  r2,
  weightedDraw,
} from "../../modules/quests/loot";
import type { Rarity } from "../../modules/quests/loot";
import {
  EMPTY_RELICS,
  ITEM_ONLY_STATS,
  TIER_STAT_REQ,
  TIER_STAT_REQ_ITEM,
  TIER_XP,
  type RelicMap,
} from "../../modules/quests/logic";
import {
  ActiveQuestModel,
  QuestLogModel,
  RelicModel,
} from "../../modules/quests/models.server";

export interface CollectQuestInput {
  requestId: string;
  wallet: string;
  questId: string;
}

export type CollectQuestResult =
  | {
      status: "ok";
      relics: RelicMap;
      xpGain: number;
      effectiveRoll: number;
      drawCount: number;
      investmentFactor: number;
      seed: string;
    }
  | { status: "unknown-quest" }
  | { status: "already-collected" }
  | { status: "not-ready"; minutesRemaining: number }
  | { status: "invalid-input" };

export async function execute(rawInput: unknown): Promise<CollectQuestResult> {
  const input = rawInput as CollectQuestInput;
  let oid: mongoose.Types.ObjectId;
  try {
    oid = new mongoose.Types.ObjectId(input.questId);
  } catch {
    return { status: "invalid-input" };
  }

  await connectDatabase();
  const quest = await ActiveQuestModel.findOne({
    _id: oid,
    wallet: input.wallet,
  }).lean();
  if (!quest) return { status: "unknown-quest" };
  if (quest.collected) return { status: "already-collected" };
  const now = Date.now();
  if (quest.completes_at > now) {
    return {
      status: "not-ready",
      minutesRemaining: Math.ceil((quest.completes_at - now) / 60000),
    };
  }

  const tier = quest.tier;
  const statReq = ITEM_ONLY_STATS.has(quest.primary_stat)
    ? (TIER_STAT_REQ_ITEM[tier] ?? 3)
    : (TIER_STAT_REQ[tier] ?? 10);

  // Base roll: dedicated seed slot.
  const seed = `${input.requestId}@base`;
  const baseRoll = seedrandom(seed)() * 100;
  const effectiveRoll = computeEffectiveRoll(
    baseRoll,
    quest.effective_primary_stat,
    statReq,
    quest.secondary_stat_value,
  );

  const baseRolls = quest.base_rolls || 2;
  const drawInfo = computeDrawCount(effectiveRoll, baseRolls);
  let drawCount = drawInfo.drawCount;

  // Item draw bonus (rarity floor + per-level chance).
  const itemRarity = quest.equipped_item_rarity;
  const itemLevel = quest.equipped_item_level || 1;
  const rarityBase =
    itemRarity && ["rare", "epic", "legendary"].includes(itemRarity) ? 1 : 0;
  const levelChance = itemRarity ? Math.min((itemLevel - 1) * 0.05, 1.0) : 0;
  drawCount += rarityBase;
  if (
    levelChance > 0 &&
    seedrandom(`${input.requestId}@lvl`)() < levelChance
  ) {
    drawCount += 1;
  }

  // Affinity (fractional bonus draws).
  const rawAff = getAffinityBonus(quest.item_attribute_value);
  const affGuar = Math.floor(rawAff);
  const affFrac = rawAff - affGuar;
  const affRng = seedrandom(`${input.requestId}@aff`)();
  drawCount += affGuar + (affFrac > 0 && affRng < affFrac ? 1 : 0);

  // Loot draws.
  const lootTable = getLootTable(quest.quest_type, tier);
  const relics: RelicMap = { ...EMPTY_RELICS };

  for (let i = 0; i < drawCount; i++) {
    const rng = seedrandom(`${input.requestId}@drop_${i}`);
    let table = lootTable;
    if (drawInfo.shiftRareUp && i === drawCount - 1) {
      table = lootTable.map((e) => ({
        rarity: e.rarity,
        w: ["legendary", "epic", "rare"].includes(e.rarity) ? e.w * 3 : e.w,
      }));
    }
    let rarity = weightedDraw(rng, table);
    const jackpot = seedrandom(`${input.requestId}@jp_${i}`)() < JACKPOT_CHANCE;
    if (jackpot) rarity = RARITY_BUMP[rarity] ?? rarity;
    const amount = drawAmount(rng, rarity, tier);
    const finalAmount = jackpot ? r2(amount * 3) : amount;
    relics[rarity as Rarity] = r2(relics[rarity as Rarity] + finalAmount);
  }

  if (drawInfo.guaranteedLegendary) {
    const legRng = seedrandom(`${input.requestId}@leg_bonus`);
    const legAmt = drawAmount(legRng, "legendary", tier);
    relics.legendary = r2(relics.legendary + legAmt);
  }

  // Investment-factor anti-farm scaling.
  const invFactor = computeInvestmentFactor(
    quest.equipped_item_rarity ?? null,
    quest.equipped_item_level,
    DEFAULT_INVESTMENT,
  );
  if (invFactor < 1) {
    (Object.keys(relics) as Rarity[]).forEach((k) => {
      relics[k] = r2(relics[k] * invFactor);
    });
  }

  // Mark collected first — guard against double-credit if a write fails downstream.
  const claimed = await ActiveQuestModel.findOneAndUpdate(
    { _id: oid, wallet: input.wallet, collected: false },
    { $set: { collected: true, collected_at: now } },
    { new: true },
  ).lean();
  if (!claimed) return { status: "already-collected" };

  // Issue relics.
  for (const r of Object.keys(relics) as Rarity[]) {
    if (relics[r] <= 0) continue;
    await RelicModel.updateOne(
      { wallet: input.wallet, type: `${r}_relics` },
      {
        $setOnInsert: { wallet: input.wallet, username: quest.username, version: 1 },
        $inc: { amount: relics[r] },
      },
      { upsert: true },
    );
  }

  const xpGain = TIER_XP[tier] || 25;
  await PlayerModel.updateOne(
    { wallet: input.wallet },
    { $inc: { experience: xpGain, version: 1 } },
  );

  await QuestLogModel.create({
    wallet: input.wallet,
    username: quest.username,
    action: "collect",
    request_id: input.requestId,
    quest_type: quest.quest_type,
    tier,
    name: quest.name,
    board_date: quest.board_date,
    base_roll: baseRoll,
    effective_roll: effectiveRoll,
    draw_count: drawCount,
    rewards: relics,
    xp: xpGain,
    seed,
    time: new Date(),
  }).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });

  return {
    status: "ok",
    relics,
    xpGain,
    effectiveRoll,
    drawCount,
    investmentFactor: invFactor,
    seed,
  };
}
