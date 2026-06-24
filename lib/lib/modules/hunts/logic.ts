/**
 * Phase 7 — Abyssal Hunts (Boss Fights) math.
 *
 * Pure functions only. Trench config, hit/miss resolution, mintCrate
 * drop-table rolling, and the player-level / cooldown gates live here.
 * The `hunt-boss` event handler in `lib/events/hunt-boss` is responsible
 * for atomic DB writes (cooldown reservation, XP grant, shards upsert,
 * audit log).
 *
 * RNG: every roll is seeded with `${requestId}@${serverTs}@${nonce}-boss`
 * so a hunt can be replayed and verified off-chain.
 */
import seedrandom from "seedrandom";

export const TRENCH_COOLDOWN_MS = 4 * 60 * 60 * 1000; // 4h per trench
export const HUNT_XP_REWARD = 100;

export type ConsumableRarity = "uncommon" | "rare" | "epic" | "legendary";
export type DropRarity = "common" | ConsumableRarity;
export type DropKind = "consumable" | "crate";

export interface TrenchConfig {
  biolumen: number;
  /** 4 ascending thresholds in [0, 1001] keyed against `rng()*1001`. */
  rarityThresholds: number[];
  rarityValues: ConsumableRarity[];
  /** 2 ascending thresholds in [0, 1001]. */
  dropThresholds: number[];
  dropValues: DropKind[];
}

export type TrenchName =
  | "Tidewreck"
  | "Lumengrove"
  | "Maelstrom"
  | "Voidshelf"
  | "Cradle"
  | "Sunspire";

export const TRENCH_CONFIG: Record<TrenchName, TrenchConfig> = {
  Tidewreck: {
    biolumen: 1,
    rarityThresholds: [950, 985, 995, 1000],
    rarityValues: ["uncommon", "rare", "epic", "legendary"],
    dropThresholds: [900, 1000],
    dropValues: ["consumable", "crate"],
  },
  Lumengrove: {
    biolumen: 2,
    rarityThresholds: [949, 983, 993, 1000],
    rarityValues: ["uncommon", "rare", "epic", "legendary"],
    dropThresholds: [750, 1000],
    dropValues: ["consumable", "crate"],
  },
  Maelstrom: {
    biolumen: 2,
    rarityThresholds: [948, 982, 992, 1000],
    rarityValues: ["uncommon", "rare", "epic", "legendary"],
    dropThresholds: [750, 1000],
    dropValues: ["consumable", "crate"],
  },
  Voidshelf: {
    biolumen: 2,
    rarityThresholds: [947.5, 981, 991, 1000],
    rarityValues: ["uncommon", "rare", "epic", "legendary"],
    dropThresholds: [500, 1000],
    dropValues: ["consumable", "crate"],
  },
  Cradle: {
    biolumen: 2,
    rarityThresholds: [947, 980.5, 990.5, 1000],
    rarityValues: ["uncommon", "rare", "epic", "legendary"],
    dropThresholds: [750, 1000],
    dropValues: ["consumable", "crate"],
  },
  Sunspire: {
    biolumen: 2,
    rarityThresholds: [930, 975, 993, 1000],
    rarityValues: ["uncommon", "rare", "epic", "legendary"],
    dropThresholds: [750, 1000],
    dropValues: ["consumable", "crate"],
  },
};

/** Per-trench player-level gate (asc). */
export const TRENCH_LEVEL_REQUIREMENT: Record<TrenchName, number> = {
  Tidewreck: 1,
  Lumengrove: 5,
  Maelstrom: 10,
  Voidshelf: 15,
  Cradle: 20,
  Sunspire: 25,
};

export const TRENCH_NAMES = Object.keys(TRENCH_CONFIG) as TrenchName[];

export function isTrench(name: string): name is TrenchName {
  return (TRENCH_NAMES as string[]).includes(name);
}

/** Consumable rarity → permissible types (verbatim from `boss.js`). */
export const CONSUMABLE_TABLE: Record<ConsumableRarity, string[]> = {
  uncommon: ["attack", "claim", "crit", "damage", "dodge"],
  rare: ["rage", "impenetrable", "overload", "rogue", "battle", "fury"],
  epic: ["protection", "focus"],
  legendary: ["protection", "focus"],
};

export interface HuntPrereqInput {
  trench: TrenchName;
  player: { level: number; biolumen: number; favor?: number };
  trenchLastBattle: number;
  /** Optional Aetheria realm-favor gate (Phase D). Defaults to 0 (no gate). */
  favorGate?: number;
  now?: number;
}

export type HuntPrereqResult =
  | { ok: true }
  | {
      ok: false;
      reason:
        | "level-gate"
        | "insufficient-biolumen"
        | "trench-cooldown"
        | "favor-gate";
      detail?: { required?: number; have?: number; readyAt?: number };
    };

export function checkHuntPrereqs(input: HuntPrereqInput): HuntPrereqResult {
  const now = input.now ?? Date.now();
  const cfg = TRENCH_CONFIG[input.trench];
  const required = TRENCH_LEVEL_REQUIREMENT[input.trench];

  if ((input.player.level ?? 0) < required) {
    return {
      ok: false,
      reason: "level-gate",
      detail: { required, have: input.player.level ?? 0 },
    };
  }
  const favorGate = input.favorGate ?? 0;
  if (favorGate > 0 && (input.player.favor ?? 0) < favorGate) {
    return {
      ok: false,
      reason: "favor-gate",
      detail: { required: favorGate, have: input.player.favor ?? 0 },
    };
  }
  if ((input.player.biolumen ?? 0) < cfg.biolumen) {
    return {
      ok: false,
      reason: "insufficient-biolumen",
      detail: { required: cfg.biolumen, have: input.player.biolumen ?? 0 },
    };
  }
  if (input.trenchLastBattle + TRENCH_COOLDOWN_MS > now) {
    return {
      ok: false,
      reason: "trench-cooldown",
      detail: { readyAt: input.trenchLastBattle + TRENCH_COOLDOWN_MS },
    };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Phase D — Aetheria dungeon catalog (15 dungeons across 5 Realms).
// Maps each themed dungeon onto an existing trench + adds a realm-favor gate.
// Tier mapping: T1→Tidewreck, T2→Lumengrove, T3→Voidshelf, T4→Cradle,
// T5→Sunspire. Favor gates: T1:0, T2:25, T3:75, T4:150, T5:250.
// Back-compat: callers that pass `trench` directly bypass this catalog.
// ---------------------------------------------------------------------------

export type DungeonTier = "T1" | "T2" | "T3" | "T4" | "T5";

export interface DungeonEntry {
  id: string;
  realmId: string;
  tier: DungeonTier;
  trench: TrenchName;
  favorGate: number;
  biolumenCost: number;
}

const DUNGEON_TIER_TO_TRENCH: Record<DungeonTier, TrenchName> = {
  T1: "Tidewreck",
  T2: "Lumengrove",
  T3: "Voidshelf",
  T4: "Cradle",
  T5: "Sunspire",
};

const DUNGEON_TIER_FAVOR_GATE: Record<DungeonTier, number> = {
  T1: 0,
  T2: 25,
  T3: 75,
  T4: 150,
  T5: 250,
};

const defDungeon = (
  id: string,
  realmId: string,
  tier: DungeonTier,
): DungeonEntry => {
  const trench = DUNGEON_TIER_TO_TRENCH[tier];
  return {
    id,
    realmId,
    tier,
    trench,
    favorGate: DUNGEON_TIER_FAVOR_GATE[tier],
    biolumenCost: TRENCH_CONFIG[trench].biolumen,
  };
};

export const DUNGEON_CATALOG: Record<string, DungeonEntry> = Object.fromEntries(
  [
    // Sylvanmere
    defDungeon("whisperroot-hollow", "sylvanmere", "T1"),
    defDungeon("moonweave-spire", "sylvanmere", "T2"),
    defDungeon("thornwardens-vault", "sylvanmere", "T3"),
    // Lumengarde
    defDungeon("sunken-chapel", "lumengarde", "T1"),
    defDungeon("cathedral-of-bones", "lumengarde", "T2"),
    defDungeon("vault-saint-king", "lumengarde", "T3"),
    // Frostmark
    defDungeon("howling-cairns", "frostmark", "T1"),
    defDungeon("icehome-stronghold", "frostmark", "T2"),
    defDungeon("frost-jarl-throne", "frostmark", "T3"),
    // Emberforge
    defDungeon("soot-warrens", "emberforge", "T1"),
    defDungeon("anvilheart-foundry", "emberforge", "T2"),
    defDungeon("magma-crown", "emberforge", "T3"),
    // Frontline
    defDungeon("the-breach", "frontline", "T4"),
    defDungeon("wyrmscar-wastes", "frontline", "T4"),
    defDungeon("sundered-gate", "frontline", "T5"),
  ].map((d) => [d.id, d] as const),
);

export const DUNGEON_IDS = Object.keys(DUNGEON_CATALOG);

export function resolveDungeon(id: string): DungeonEntry | undefined {
  return DUNGEON_CATALOG[id];
}

export type HuntOutcome =
  | {
      kind: "miss";
      rarity: DropRarity;
      shards: number;
    }
  | {
      kind: "hit";
      drop:
        | { kind: "consumable"; rarity: ConsumableRarity; type: string }
        | { kind: "crate"; rarity: ConsumableRarity };
    };

export interface HuntResolveInput {
  seed: string;
  trench: TrenchName;
  /** player.stats.luck — 0..100 */
  luck: number;
}

/**
 * Resolves a hunt. Mirrors `mintCrate(...)` from `boss.js`:
 *   roll  = rng()*100  → hit/miss vs luck
 *   roll2 = rng()*100  → shard rarity bucket (miss path)
 *   roll3 = rng()*1001 → item rarity bucket (hit path, per trench)
 *   roll4 = rng()*1001 → drop bucket (consumable | crate)
 *   roll5 = rng()      → consumable type pick when drop is consumable
 */
export function resolveHunt(input: HuntResolveInput): HuntOutcome {
  const rng = seedrandom(input.seed + "-boss");
  const luck = input.luck ?? 0;
  const roll = rng() * 100;

  if (roll > luck) {
    // MISS — award Shards
    let luckMod = luck / 5;
    if (input.trench === "Tidewreck") luckMod /= 2;
    const minThreshold = 0.1;
    const roll2 = rng() * 100;

    let rarity: DropRarity;
    let amount: number;
    if (roll2 <= 70) {
      rarity = "common";
      amount = Math.max(rng() * 1.25 * luckMod + 1, minThreshold);
    } else if (roll2 <= 90) {
      rarity = "uncommon";
      amount = Math.max(rng() * 1.0 * luckMod + 1, minThreshold);
    } else if (roll2 <= 98) {
      rarity = "rare";
      amount = Math.max(rng() * 0.75 * luckMod + 1, minThreshold);
    } else if (roll2 <= 99) {
      rarity = "epic";
      amount = Math.max(rng() * 0.5 * luckMod + 1, minThreshold);
    } else {
      rarity = "legendary";
      amount = Math.max(0.1 * luckMod, minThreshold);
    }
    return {
      kind: "miss",
      rarity,
      shards: Number.parseFloat(amount.toFixed(3)),
    };
  }

  // HIT — mintCrate
  const cfg = TRENCH_CONFIG[input.trench];
  const rarityRoll = rng() * 1001;
  let rarity: ConsumableRarity = cfg.rarityValues[cfg.rarityValues.length - 1];
  for (let i = 0; i < cfg.rarityThresholds.length; i += 1) {
    if (rarityRoll <= cfg.rarityThresholds[i]) {
      rarity = cfg.rarityValues[i];
      break;
    }
  }

  const dropRoll = rng() * 1001;
  let dropKind: DropKind = cfg.dropValues[cfg.dropValues.length - 1];
  for (let i = 0; i < cfg.dropThresholds.length; i += 1) {
    if (dropRoll <= cfg.dropThresholds[i]) {
      dropKind = cfg.dropValues[i];
      break;
    }
  }

  if (dropKind === "crate") {
    return { kind: "hit", drop: { kind: "crate", rarity } };
  }

  const pool = CONSUMABLE_TABLE[rarity];
  const idx = Math.floor(rng() * pool.length);
  return {
    kind: "hit",
    drop: { kind: "consumable", rarity, type: pool[idx] },
  };
}
