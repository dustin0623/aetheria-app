/**
 * Phase 11 — Mareth consumables.
 *
 * TerraCore consumable types map 1:1 onto Mareth themes; the numeric
 * effects are unchanged so balance work doesn't have to be redone.
 * `apply` describes the state mutation each consumable performs when
 * `use-consumable` consumes one. Stat-buff entries push the activation
 * timestamp onto a per-key `consumables.<key>_times` array (matches
 * TerraCore parity); decay is applied by Phase 2's combat path.
 */

export type ConsumableKey =
  | "ward" // protection — block raids
  | "focus" // bypass damage>defense check + dodge once
  | "surge" // +1 attack charge
  | "tide_call" // +1 claim charge
  | "strike_buff" // +crit
  | "tide_buff" // +damage
  | "current_buff" // +dodge
  | "rage_buff" // themed
  | "impenetrable_buff"
  | "overload_buff"
  | "rogue_buff"
  | "battle_buff" // reset boss cooldowns
  | "fury_buff"; // +4 attacks

export interface ConsumableEffect {
  /** Field on `players` to $inc by `delta`. */
  inc?: { field: string; delta: number };
  /** Field on `players.consumables` to $push timestamp into. */
  pushTime?: string;
  /** Custom side-effect kind handled inline (rare). */
  custom?: "reset-boss-cooldowns";
}

export const CONSUMABLES: Record<ConsumableKey, ConsumableEffect> = {
  ward: {
    inc: { field: "consumables.protection", delta: 1 },
    pushTime: "consumables.protection_times",
  },
  focus: {
    inc: { field: "consumables.focus", delta: 1 },
    pushTime: "consumables.focus_times",
  },
  surge: { inc: { field: "attacks", delta: 1 } },
  tide_call: { inc: { field: "claims", delta: 1 } },
  strike_buff: {
    inc: { field: "consumables.crit", delta: 1 },
    pushTime: "consumables.crit_times",
  },
  tide_buff: {
    inc: { field: "consumables.damage", delta: 1 },
    pushTime: "consumables.damage_times",
  },
  current_buff: {
    inc: { field: "consumables.dodge", delta: 1 },
    pushTime: "consumables.dodge_times",
  },
  rage_buff: {
    inc: { field: "consumables.rage", delta: 1 },
    pushTime: "consumables.rage_times",
  },
  impenetrable_buff: {
    inc: { field: "consumables.impenetrable", delta: 1 },
    pushTime: "consumables.impenetrable_times",
  },
  overload_buff: {
    inc: { field: "consumables.overload", delta: 1 },
    pushTime: "consumables.overload_times",
  },
  rogue_buff: {
    inc: { field: "consumables.rogue", delta: 1 },
    pushTime: "consumables.rogue_times",
  },
  battle_buff: { custom: "reset-boss-cooldowns" },
  fury_buff: { inc: { field: "attacks", delta: 4 } },
};

/** Forging cost — 100 relics of `<rarity>_relics` → one `<rarity>` chest. */
export const FORGE_RELIC_COST = 100;

export function isConsumableKey(key: string): key is ConsumableKey {
  return Object.prototype.hasOwnProperty.call(CONSUMABLES, key);
}

/** Storage key — keeps the TerraCore "<key>_consumable" suffix. */
export function consumableStorageType(key: ConsumableKey): string {
  return `${key}_consumable`;
}
