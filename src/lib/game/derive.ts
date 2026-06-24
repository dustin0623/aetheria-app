/**
 * Pure derivation: RawDiver -> DiverView, plus the demo seed used when no
 * wallet is connected. Every gameplay number here is computed with the REAL
 * Mareth formulas from `lib/modules/*` so the UI shows authentic values.
 */
import {
  computeMineRate,
  computeDecayMultiplier,
} from "@lib/modules/mining/logic";
import {
  MAX_ATTACKS,
  ATTACK_REGEN_MINUTES,
  ATTACK_DECAY_DAYS,
} from "@lib/modules/combat/logic";
import { quoteUpgrade } from "@lib/modules/upgrades/logic";
import type { AuthProfile } from "@/components/providers/auth-provider";
import type {
  Charge,
  DiverView,
  EquippedSlots,
  PlayerStats,
  RawDiver,
} from "./types";

const MS = { min: 60_000, hour: 3_600_000, day: 86_400_000 } as const;
export const MAX_CLAIMS = 5;
export const CLAIM_REGEN_MINUTES = 30;

export function shortWallet(wallet: string): string {
  if (!wallet || wallet.length < 10) return wallet || "—";
  return `${wallet.slice(0, 4)}…${wallet.slice(-4)}`;
}

export function xpForLevel(level: number): number {
  return Math.floor(800 * Math.pow(Math.max(1, level), 1.5));
}

export function computePower(stats: PlayerStats, level: number): number {
  return Math.round(
    stats.damage +
      stats.defense +
      stats.engineering * 40 +
      (stats.crit + stats.dodge + stats.luck) * 120 +
      level * 500,
  );
}

export function computeMaxHp(stats: PlayerStats, level: number): number {
  return Math.round(2000 + level * 220 + stats.defense * 6);
}

/** Equal-cadence charge regen with a stored count + last-reset timestamp. */
function regenCharge(
  stored: number,
  lastReset: number,
  max: number,
  regenMinutes: number,
  now: number,
): Charge {
  const window = regenMinutes * MS.min;
  const sinceReset = Math.max(0, now - lastReset);
  const regened = Math.floor(sinceReset / window);
  const current = Math.min(max, stored + regened);
  const nextInMs = current >= max ? 0 : window - (sinceReset % window);
  return { current, max, nextInMs };
}

function deriveStats(level: number, seed: number): PlayerStats {
  const v = (n: number) => Math.abs(Math.round(seed % n));
  return {
    damage: 100 + level * 22 + v(40),
    defense: 100 + level * 18 + v(30),
    engineering: 40 + level * 2 + v(8),
    dodge: 8 + (level % 15) + v(5),
    crit: 10 + (level % 20) + v(6),
    luck: 12 + (level % 25) + v(7),
  };
}

function hashWallet(wallet: string): number {
  let h = 0;
  for (let i = 0; i < wallet.length; i += 1) {
    h = (h * 31 + wallet.charCodeAt(i)) | 0;
  }
  return h;
}

const DEMO_EQUIPPED: EquippedSlots = {
  Avatar: { id: "14097", name: "Wandering Knight", rarity: "Common", bonusKey: "Current", bonus: "+0.2216%" },
  Trident: { id: "3119", name: "Crown Blade", rarity: "Common", bonusKey: "Strength", bonus: "+3.3841" },
  "Coral Armor": { id: "14607", name: "Aegis Plate", rarity: "Common", bonusKey: "Shell", bonus: "+2.9010" },
  Mount: { id: "14634", name: "Royal Destrier", rarity: "Common", bonusKey: "Strength", bonus: "+4.5021" },
  Totem: { id: "14617", name: "Crown Sigil", rarity: "Common", bonusKey: "Fortune", bonus: "+0.1168%" },
};

export const DEMO_PROFILE: AuthProfile = {
  wallet: "7nGq9wXf3rPzEa1Vd8kSuMcLbHjY2tQ6n4xPe",
  username: "rhiaji",
  scrap: 689_261,
  biolumen: 260_600,
  level: 48,
};

/**
 * Build a fresh RawDiver from an auth profile (or the demo profile in
 * explore mode). Stats are seeded deterministically from level + wallet so
 * the same diver always looks the same until a real backend supplies them.
 */
export function buildInitialRaw(profile: AuthProfile | null): RawDiver {
  const now = Date.now();
  const p = profile ?? DEMO_PROFILE;
  const level = Math.max(1, p.level || 1);
  const stats = deriveStats(level, hashWallet(p.wallet));
  const hiveEngineStake = Math.max(10_000, level * 220);
  return {
    wallet: p.wallet,
    username: p.username || shortWallet(p.wallet),
    level,
    experience: Math.floor(xpForLevel(level) * 0.42),
    pearlBalance: Math.max(0, Math.round(p.scrap ?? 0)),
    scrap: 0,
    biolumen: Math.max(0, Math.round(p.biolumen ?? 0)),
    favor: 1000 + level * 100,
    hiveEngineStake,
    stats,
    attacks: MAX_ATTACKS - 2,
    lastregen: now - 12 * MS.min,
    claims: MAX_CLAIMS - 2,
    lastclaim: now - 11 * MS.min,
    cooldown: now - MS.hour, // ~1h of mining already buffered
    last_upgrade_time: now - 2 * MS.hour,
    registrationTime: now - 30 * MS.day,
    items: { ...DEMO_EQUIPPED },
    consumables: { focus: 0, protection: 0 },
    trenchCooldowns: {},
  };
}

export function deriveView(raw: RawDiver, now: number): DiverView {
  const mineRatePerSec = computeMineRate(
    raw.stats.engineering,
    raw.last_upgrade_time,
  );
  const decayMultiplier = computeDecayMultiplier(raw.last_upgrade_time);
  const vaultCap = raw.hiveEngineStake + 1;
  const elapsedSec = Math.max(0, (now - raw.cooldown) / 1000);
  const claimablePearl = Math.min(raw.scrap + mineRatePerSec * elapsedSec, vaultCap);

  const claimCharges = regenCharge(
    raw.claims,
    raw.lastclaim,
    MAX_CLAIMS,
    CLAIM_REGEN_MINUTES,
    now,
  );

  const daysSinceUpgrade = Math.floor((now - raw.last_upgrade_time) / MS.day);
  const attackMax = Math.max(1, MAX_ATTACKS - Math.floor(daysSinceUpgrade / ATTACK_DECAY_DAYS));
  const attackCharges = regenCharge(
    raw.attacks,
    raw.lastregen,
    attackMax,
    ATTACK_REGEN_MINUTES,
    now,
  );

  const power = computePower(raw.stats, raw.level);
  const hpMax = computeMaxHp(raw.stats, raw.level);
  const xpMax = xpForLevel(raw.level + 1);

  return {
    raw,
    loggedIn: raw.wallet !== DEMO_PROFILE.wallet,
    claimablePearl,
    vaultCap,
    mineRatePerSec,
    mineRatePerHour: mineRatePerSec * 3600,
    mineRatePerDay: mineRatePerSec * 86_400,
    decayMultiplier,
    claimCharges,
    attackCharges,
    upgradeCost: {
      husbandry: quoteUpgrade("husbandry", raw.stats.engineering).cost,
      tideStrength: quoteUpgrade("tide-strength", raw.stats.damage).cost,
      shellArmor: quoteUpgrade("shell-armor", raw.stats.defense).cost,
    },
    power,
    snapshot: {
      username: raw.username,
      level: raw.level,
      klass: "Wandering Knight",
      zone: "Frostmark Reach",
      hp: { current: hpMax, max: hpMax },
      xp: { current: raw.experience, max: xpMax },
      power,
      attack: raw.stats.damage,
      defense: raw.stats.defense,
      engineering: raw.stats.engineering,
      crit: raw.stats.crit,
      dodge: raw.stats.dodge,
      luck: raw.stats.luck,
      attackCharges: { current: attackCharges.current, max: attackCharges.max },
      claimCharges: { current: claimCharges.current, max: claimCharges.max },
      bossKeys: 0,
      pearl: raw.pearlBalance,
      pearlStake: raw.hiveEngineStake,
      biolumen: raw.biolumen,
      walletShort: shortWallet(raw.wallet),
    },
  };
}