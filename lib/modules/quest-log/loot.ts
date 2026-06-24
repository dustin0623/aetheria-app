/**
 * Phase 9 — Quest loot math (ported verbatim from TerraCore
 * `services/smart-contract/lib/quest-loot.js`).
 *
 * Pure functions only — all randomness is supplied by a seeded RNG so
 * outcomes are reproducible and verifiable on-chain. Lives outside the
 * event handlers so the economy sim and unit tests can drive the exact
 * production logic.
 */
import seedrandom from "seedrandom";

export type QuestType = "combat" | "salvage" | "stealth" | "fortune" | "defense";
export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export const RARITY_ORDER: Rarity[] = [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
];

export const RARITY_BUMP: Record<Rarity, Rarity> = {
  common: "uncommon",
  uncommon: "rare",
  rare: "epic",
  epic: "legendary",
  legendary: "legendary",
};

export const JACKPOT_CHANCE = 0.02;

const BASE_LOOT_PROFILES: Record<QuestType, { r: Rarity; w: number }[]> = {
  combat: [
    { r: "legendary", w: 1 },
    { r: "epic", w: 5 },
    { r: "rare", w: 20 },
    { r: "uncommon", w: 38 },
    { r: "common", w: 36 },
  ],
  salvage: [
    { r: "legendary", w: 1 },
    { r: "epic", w: 3 },
    { r: "rare", w: 12 },
    { r: "uncommon", w: 43 },
    { r: "common", w: 41 },
  ],
  stealth: [
    { r: "legendary", w: 1 },
    { r: "epic", w: 5 },
    { r: "rare", w: 18 },
    { r: "uncommon", w: 39 },
    { r: "common", w: 37 },
  ],
  fortune: [
    { r: "legendary", w: 2 },
    { r: "epic", w: 7 },
    { r: "rare", w: 20 },
    { r: "uncommon", w: 36 },
    { r: "common", w: 35 },
  ],
  defense: [
    { r: "legendary", w: 1 },
    { r: "epic", w: 4 },
    { r: "rare", w: 15 },
    { r: "uncommon", w: 41 },
    { r: "common", w: 39 },
  ],
};

const AMOUNT_BASE: Record<Rarity, { min: number; max: number }> = {
  common: { min: 0.01, max: 1.49 },
  uncommon: { min: 0.01, max: 1.01 },
  rare: { min: 0.01, max: 0.6 },
  epic: { min: 0.01, max: 0.37 },
  legendary: { min: 0.01, max: 0.53 },
};

const TIER_SCALE: Record<number, number> = {
  1: 0.7,
  2: 0.58,
  3: 0.48,
  4: 0.4,
  5: 0.32,
};

const LOW_TIER_RARITY_MULT: Record<number, Partial<Record<Rarity, number>>> = {
  1: { legendary: 0, epic: 0.05, rare: 0.3 },
  2: { legendary: 0.1, epic: 0.3, rare: 0.55 },
  3: { legendary: 0.55, epic: 0.8 },
};

export const DEFAULT_INVESTMENT = {
  floor: 0.3,
  rarityWeight: {
    none: 0,
    common: 0.1,
    uncommon: 0.3,
    rare: 0.6,
    epic: 0.85,
    legendary: 1.0,
  } as Record<string, number>,
  levelFull: 10,
  levelBase: 0.6,
};

export function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Affinity bonus: item's primary-stat attribute → 0-1 extra fractional draws. */
export function getAffinityBonus(attrValue: number | undefined | null): number {
  if (!attrValue || attrValue <= 0) return 0;
  return Math.min(attrValue * 4, 1.0);
}

export function getLootTable(
  questType: QuestType,
  tier: number,
): { rarity: Rarity; w: number }[] {
  const base = BASE_LOOT_PROFILES[questType] ?? BASE_LOOT_PROFILES.combat;
  const shift = (tier - 1) * 2;
  let table = base.map((entry, i) => ({
    rarity: entry.r,
    w: Math.max(
      1,
      i === 0
        ? entry.w + shift * 2
        : i === 1
          ? entry.w + shift
          : i >= 3
            ? entry.w - shift
            : entry.w,
    ),
  }));
  const mult = LOW_TIER_RARITY_MULT[tier];
  if (mult) {
    table = table.map((e) => ({
      rarity: e.rarity,
      w: mult[e.rarity] != null ? e.w * (mult[e.rarity] as number) : e.w,
    }));
  }
  return table;
}

export function weightedDraw(
  rng: () => number,
  table: { rarity: Rarity; w: number }[],
): Rarity {
  const total = table.reduce((s, e) => s + e.w, 0);
  let roll = rng() * total;
  for (const entry of table) {
    if (entry.w <= 0) continue;
    roll -= entry.w;
    if (roll <= 0) return entry.rarity;
  }
  return table[table.length - 1].rarity;
}

export function drawAmount(
  rng: () => number,
  rarity: Rarity,
  tier: number,
): number {
  const scale = TIER_SCALE[tier] ?? 0.7;
  const base = AMOUNT_BASE[rarity];
  const raw = base.min + rng() * (base.max - base.min);
  const fortuneVariance = 0.2 + rng() * 1.6;
  return Math.round(raw * scale * fortuneVariance * 100) / 100;
}

export function computeEffectiveRoll(
  baseRoll: number,
  effectivePrimaryStat: number,
  statReq: number,
  secondaryStatValue: number | null,
): number {
  const statMod = Math.max(
    0,
    Math.min((effectivePrimaryStat - statReq) / (statReq * 4), 0.75),
  );
  const secBonus =
    secondaryStatValue != null
      ? Math.min((secondaryStatValue / Math.max(statReq, 1)) * 8, 8)
      : 0;
  return baseRoll * (1 + statMod) + secBonus;
}

export function computeDrawCount(
  effectiveRoll: number,
  baseRolls: number,
): { drawCount: number; guaranteedLegendary: boolean; shiftRareUp: boolean } {
  let drawCount: number;
  let guaranteedLegendary = false;
  let shiftRareUp = false;

  if (effectiveRoll < 35)
    drawCount = Math.max(1, Math.floor(baseRolls * 0.5));
  else if (effectiveRoll < 65) drawCount = baseRolls;
  else if (effectiveRoll < 100) drawCount = Math.ceil(baseRolls * 1.5);
  else if (effectiveRoll < 130) drawCount = baseRolls * 2;
  else if (effectiveRoll < 155) {
    drawCount = Math.ceil(baseRolls * 2.5);
    shiftRareUp = true;
  } else if (effectiveRoll < 175) drawCount = baseRolls * 3;
  else {
    drawCount = baseRolls * 3;
    guaranteedLegendary = true;
  }
  return { drawCount, guaranteedLegendary, shiftRareUp };
}

export function computeInvestmentFactor(
  itemRarity: string | null | undefined,
  itemLevel: number | null | undefined,
  cfg: typeof DEFAULT_INVESTMENT = DEFAULT_INVESTMENT,
): number {
  const { floor, rarityWeight, levelFull, levelBase } = cfg;
  const rw =
    itemRarity && rarityWeight[itemRarity] != null
      ? rarityWeight[itemRarity]
      : rarityWeight.none || 0;
  const lvl = Math.max(1, itemLevel || 1);
  const levelComponent =
    levelFull > 1 ? Math.min((lvl - 1) / (levelFull - 1), 1) : 1;
  const gearScore = Math.min(
    rw * (levelBase + (1 - levelBase) * levelComponent),
    1,
  );
  const factor = floor + (1 - floor) * gearScore;
  return Math.min(Math.max(factor, floor), 1);
}

/** Construct a seeded RNG keyed by (requestId, nonce). */
export function createQuestRng(requestId: string, nonce: string): () => number {
  return seedrandom(`${requestId}@${nonce}`);
}
