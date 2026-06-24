/**
 * Phase 9 — Quest start logic (tier gates, cost table, type mapping).
 *
 * Mareth retains TerraCore's five quest archetypes and remaps the
 * underlying stat keys to the on-chain Mareth schema. PEARL replaces
 * SCRAP as the burned currency; the `players.scrap` field still stores
 * the in-game PEARL balance (see Phase 4 — naming was kept stable to
 * preserve the existing event log / battle log shapes).
 */
import type { QuestType, Rarity } from "../quest-log/loot";

export const TIER_LEVEL_REQ: Record<number, number> = {
  1: 1,
  2: 10,
  3: 25,
  4: 50,
  5: 100,
};

export const TIER_STAT_REQ: Record<number, number> = {
  1: 10,
  2: 50,
  3: 100,
  4: 200,
  5: 500,
};

export const TIER_STAT_REQ_ITEM: Record<number, number> = {
  1: 2,
  2: 5,
  3: 12,
  4: 20,
  5: 40,
};

export const TIER_BASE_COST: Record<number, number> = {
  1: 20,
  2: 100,
  3: 235,
  4: 985,
  5: 4010,
};

export const TIER_DURATION_HOURS: Record<number, number> = {
  1: 1,
  2: 4,
  3: 12,
  4: 24,
  5: 48,
};

export const TIER_BASE_ROLLS: Record<number, number> = {
  1: 2,
  2: 3,
  3: 4,
  4: 6,
  5: 10,
};

export const TIER_XP: Record<number, number> = {
  1: 25,
  2: 50,
  3: 100,
  4: 200,
  5: 400,
};

export const ITEM_ONLY_STATS = new Set(["luck", "dodge"]);

export type ItemSlot = "weapon" | "special" | "armor" | "avatar" | "ship";

export interface QuestTypeMap {
  primary: "damage" | "engineering" | "dodge" | "luck" | "defense";
  secondary: "crit" | "luck" | null;
  item: ItemSlot;
}

export const QUEST_TYPE_MAP: Record<QuestType, QuestTypeMap> = {
  combat: { primary: "damage", secondary: "crit", item: "weapon" },
  salvage: { primary: "engineering", secondary: null, item: "special" },
  stealth: { primary: "dodge", secondary: "luck", item: "armor" },
  fortune: { primary: "luck", secondary: "crit", item: "avatar" },
  defense: { primary: "defense", secondary: null, item: "ship" },
};

export function tierStatReq(tier: number, primaryStat: string): number {
  return ITEM_ONLY_STATS.has(primaryStat)
    ? TIER_STAT_REQ_ITEM[tier]
    : TIER_STAT_REQ[tier];
}

/** Sum a primary stat across equipped items (for luck/dodge) or the single quest slot. */
export function getItemAttributeBonus(
  items: Record<string, { attributes?: Record<string, number> } | undefined> | undefined,
  questType: QuestType,
): number {
  const mapping = QUEST_TYPE_MAP[questType];
  if (!mapping) return 0;
  const primaryStat = mapping.primary;
  if (ITEM_ONLY_STATS.has(primaryStat)) {
    if (!items) return 0;
    let total = 0;
    for (const slot of Object.values(items)) {
      if (slot?.attributes) total += slot.attributes[primaryStat] ?? 0;
    }
    return total;
  }
  const item = items?.[mapping.item];
  return item?.attributes?.[primaryStat] ?? 0;
}

export interface RelicMap {
  common: number;
  uncommon: number;
  rare: number;
  epic: number;
  legendary: number;
}

export const EMPTY_RELICS: RelicMap = {
  common: 0,
  uncommon: 0,
  rare: 0,
  epic: 0,
  legendary: 0,
};

export type RelicType = `${Rarity}_relics`;
