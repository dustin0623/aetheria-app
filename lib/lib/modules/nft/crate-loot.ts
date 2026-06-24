/**
 * Phase 8 — Pure crate → item → salvage math.
 *
 * Ported verbatim from TerraCore `services/nft/lib/crate-loot.js`
 * (see `reference/TerraCore-Smart-Contract/services/nft/lib/crate-loot.js`).
 *
 * Nothing here touches Mongo or Solana. All randomness is supplied by
 * the caller's seeded RNG, and `roll` is the integer in `[0, 99999]`
 * produced by `generateRandomNumber(seed, 0, 99999)`.
 *
 * Keeping this module pure means it can be unit-tested without a DB
 * and the same functions can power an off-chain economy simulator.
 */

export type ItemType = "avatar" | "armor" | "weapon" | "special" | "ship";
export type CrateRarity =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary";
export type ItemRarity = CrateRarity;

export interface LadderStep {
  max: number;
  r: ItemRarity;
}

/**
 * Crate-rarity → item-rarity upgrade ladder. First entry whose
 * `roll <= max` wins. Thresholds are exact-equivalent of the
 * if/else chain in `open_crate` for integer rolls in [0, 99999].
 *
 *   common  : 90.000% common, 9.000% uncommon, 0.750% rare,
 *             0.200% epic, 0.050% legendary
 *   uncommon: 95.000% uncommon, 4.000% rare, 0.900% epic, 0.100% legendary
 *   rare    : 94.999% rare, 4.000% epic, 1.001% legendary
 *   epic    : 97.999% epic, 2.001% legendary
 *   legendary: 100% legendary
 */
export const DEFAULT_LADDERS: Record<CrateRarity, LadderStep[]> = {
  common: [
    { max: 90000, r: "common" },
    { max: 99000, r: "uncommon" },
    { max: 99750, r: "rare" },
    { max: 99950, r: "epic" },
    { max: Infinity, r: "legendary" },
  ],
  uncommon: [
    { max: 95000, r: "uncommon" },
    { max: 99000, r: "rare" },
    { max: 99900, r: "epic" },
    { max: Infinity, r: "legendary" },
  ],
  rare: [
    { max: 94999, r: "rare" },
    { max: 98999, r: "epic" },
    { max: Infinity, r: "legendary" },
  ],
  epic: [
    { max: 97999, r: "epic" },
    { max: Infinity, r: "legendary" },
  ],
  legendary: [{ max: Infinity, r: "legendary" }],
};

export function rollItemRarity(
  crateRarity: CrateRarity,
  roll: number,
  ladders: Record<CrateRarity, LadderStep[]> = DEFAULT_LADDERS,
): ItemRarity {
  const ladder = ladders[crateRarity];
  if (!ladder) return crateRarity;
  for (const step of ladder) {
    if (roll <= step.max) return step.r;
  }
  return ladder[ladder.length - 1].r;
}

export interface AttributeSet {
  damage: number;
  defense: number;
  engineering: number;
  dodge: number;
  crit: number;
  luck: number;
}

export interface AttributeRollResult {
  rarity_index: number;
  attributes: AttributeSet;
  att_count: number;
}

const ZERO_ATTRS = (): AttributeSet => ({
  damage: 0,
  defense: 0,
  engineering: 0,
  dodge: 0,
  crit: 0,
  luck: 0,
});

/**
 * Generate an item's attribute set for a given type + rarity, consuming
 * `rng` in the exact order `open_crate` did (epic 4/5 roll → attribute
 * selection → value rolls). Returns the rarity_index, the attribute set
 * (zero-filled for unused keys), and att_count.
 *
 * RNG draws (exact order — must not change or replay verification breaks):
 *   1. (epic only) Math.floor(rng() * 100) + 1  → 4 vs 5 attributes
 *   2. (per attribute slot, in order) Math.floor(rng() * remaining)
 *      — only when type !== weapon/armor for slot 0
 *   3. (per chosen attribute) rng() → value roll
 */
export function rollItemAttributes(
  type: ItemType,
  rarity: ItemRarity,
  rng: () => number,
): AttributeRollResult {
  const remaining: Array<keyof AttributeSet> = [
    "damage",
    "defense",
    "engineering",
    "dodge",
    "crit",
    "luck",
  ];

  let rarity_index = 1;
  if (rarity === "uncommon") rarity_index = 2;
  else if (rarity === "rare") rarity_index = 3;
  else if (rarity === "epic") {
    const roll = Math.floor(rng() * 100) + 1;
    rarity_index = roll <= 50 ? 4 : 5;
  } else if (rarity === "legendary") rarity_index = 6;

  const chosen: Array<keyof AttributeSet> = [];
  for (let i = 0; i < rarity_index; i += 1) {
    if (i === 0) {
      if (type === "weapon") {
        chosen.push("damage");
        remaining.splice(0, 1);
      } else if (type === "armor") {
        chosen.push("defense");
        remaining.splice(1, 1);
      } else {
        // avatar | ship | special — random first attribute
        const idx = Math.floor(rng() * remaining.length);
        chosen.push(remaining[idx]);
        remaining.splice(idx, 1);
      }
    } else {
      const idx = Math.floor(rng() * remaining.length);
      chosen.push(remaining[idx]);
      remaining.splice(idx, 1);
    }
  }

  const attributes = ZERO_ATTRS();
  let att_count = 0;
  for (const key of chosen) {
    const base = rng() * (rarity_index - 0.1 * rarity_index) + 0.1 * rarity_index;
    if (key === "damage") attributes.damage = base * 10;
    else if (key === "defense") attributes.defense = base * 10;
    else attributes[key] = base;
    att_count += 1;
  }

  return { rarity_index, attributes, att_count };
}

/**
 * FLUX (BIOLUMEN, in Mareth) value of salvaging an item — exact formula
 * from `salvageNFT` in `items.js`.
 */
export function salvageValue(a: AttributeSet): number {
  return (
    a.damage / 2 +
    a.defense / 2 +
    a.engineering * 5 +
    a.dodge * 5 +
    a.crit * 5 +
    a.luck * 10
  );
}

/** Uniform pick from a type's id range, inclusive. */
export function pickTemplateId(
  type: ItemType,
  rng: () => number,
): number {
  const ranges: Record<ItemType, [number, number]> = {
    avatar: [0, 43],
    armor: [1000, 1012],
    weapon: [2000, 2019],
    special: [3000, 3014],
    ship: [4000, 4016],
  };
  const [lo, hi] = ranges[type];
  return Math.floor(rng() * (hi - lo + 1)) + lo;
}

/** Uniform pick of an item type from the 5 slots. */
export function pickItemType(rng: () => number): ItemType {
  const types: ItemType[] = ["avatar", "armor", "weapon", "special", "ship"];
  return types[Math.floor(rng() * types.length)];
}
