/**
 * Local game data-layer types.
 *
 * `RawDiver` is the single mutable player record the frontend owns today
 * (persisted to localStorage by `source.ts`). It mirrors the TerraCore /
 * Mareth `PlayerDoc` field names so that swapping `source.ts` for the real
 * API later is a drop-in change — every derived view here already speaks the
 * backend's vocabulary (`scrap`, `engineering`, `last_upgrade_time`, …).
 */
import type { PlayerStats } from "@lib/modules/players/types";
import type { DiverSnapshot } from "@/components/game/GameShell";

export type { PlayerStats };

export type SlotKey = "Avatar" | "Trident" | "Coral Armor" | "Mount" | "Totem";
export type BonusKey = "Current" | "Strength" | "Shell" | "Fortune";

export interface EquippedItem {
  id: string;
  name: string;
  rarity: string;
  bonusKey: BonusKey;
  bonus: string;
}

export type EquippedSlots = Partial<Record<SlotKey, EquippedItem>>;

export interface RawDiver {
  wallet: string;
  username: string;
  level: number;
  experience: number;
  /** Spendable / claimed PEARL — shown in the top-bar PEARL pill. */
  pearlBalance: number;
  /** Mining buffer baseline captured at the last settle (`cooldown`). */
  scrap: number;
  biolumen: number;
  /** Blessing. */
  favor: number;
  /** Reef Vault stake — also the vault-cap basis (cap = stake + 1). */
  hiveEngineStake: number;
  stats: PlayerStats;
  attacks: number;
  lastregen: number;
  claims: number;
  lastclaim: number;
  /** Last mining settle timestamp. */
  cooldown: number;
  last_upgrade_time: number;
  registrationTime: number;
  items: EquippedSlots;
  consumables: { focus: number; protection: number };
  /** Per-trench last hunt timestamp. */
  trenchCooldowns: Record<string, number>;
}

export interface Charge {
  current: number;
  max: number;
  /** Milliseconds until the next +1 (0 when already full). */
  nextInMs: number;
}

export interface DiverView {
  raw: RawDiver;
  snapshot: DiverSnapshot;
  loggedIn: boolean;
  claimablePearl: number;
  vaultCap: number;
  mineRatePerSec: number;
  mineRatePerHour: number;
  mineRatePerDay: number;
  decayMultiplier: number;
  claimCharges: Charge;
  attackCharges: Charge;
  upgradeCost: { husbandry: number; tideStrength: number; shellArmor: number };
  power: number;
}

export interface GameLogEntry {
  id: string;
  ts: number;
  kind: "battle" | "hunt" | "mining" | "market" | "system";
  text: string;
  amount?: number;
  detail?: string;
}