/**
 * Phase 6 — Combat math (verbatim from TerraCore `combat.js`).
 *
 * Pure functions only: every input is provided by the caller, every roll
 * is seeded by `createSeed(requestId, nonce)`. The `raid-player` event
 * handler is responsible for DB I/O.
 */
import seedrandom from "seedrandom";

export const NEW_PLAYER_SHIELD_MS = 24 * 60 * 60 * 1000; // 24h
export const RAID_COOLDOWN_MS = 60 * 1000; // 60s between raids on same target
export const MAX_ATTACKS = 8;
export const ATTACK_REGEN_MINUTES = 30;
export const ATTACK_DECAY_DAYS = 5; // -1 max attack every 5d of inactivity

export interface AttackChargeView {
  attacks?: number;
  lastregen?: number;
  last_upgrade_time?: number;
}

/**
 * Computes current usable attack charges:
 *   - max regenerates +1 every 30 minutes (capped)
 *   - effective max decays by 1 per ATTACK_DECAY_DAYS of inactivity, floor 1
 */
export function computeCurrentAttacks(user: AttackChargeView): number {
  const daysSince = Math.floor(
    (Date.now() - (user.last_upgrade_time ?? 0)) / 86_400_000,
  );
  const weeksDecay = Math.floor(daysSince / ATTACK_DECAY_DAYS);
  const effectiveMax = Math.max(1, MAX_ATTACKS - weeksDecay);
  const minutesSince = Math.floor(
    (Date.now() - (user.lastregen ?? 0)) / 60_000,
  );
  const regenAmount = Math.floor(minutesSince / ATTACK_REGEN_MINUTES);
  return Math.min((user.attacks ?? 0) + regenAmount, effectiveMax);
}

export interface CombatStats {
  damage: number;
  defense: number;
  crit: number;
  dodge: number;
}

/**
 * Dodge (Current) check — Focus bypasses entirely.
 * Returns true if target evades.
 */
export function checkDodge(target: { stats: CombatStats }, seed: string): boolean {
  const rng = seedrandom(seed + "-dodge");
  const roll = Math.floor(rng() * 100) + 1; // 1..100
  return roll <= (target.stats.dodge ?? 0);
}

/**
 * Steal-percentage roll. Strike (crit) raises the floor.
 * Returns a number in [0, 100].
 */
export function rollAttack(
  attacker: { stats: CombatStats },
  seed: string,
): number {
  const rng = seedrandom(seed);
  const roll = rng();
  const crit = attacker.stats.crit ?? 0;
  let steal = roll * (100 - crit + 1) + crit;
  if (steal > 100) steal = 100;
  return steal;
}

/**
 * Caps stolen amount by target stash and attacker's stash overflow.
 */
export function capSteal(
  desired: number,
  targetCurrentScrap: number,
  attackerCurrentScrap: number,
  attackerStaked: number,
): number {
  let steal = desired;
  if (steal > targetCurrentScrap) steal = targetCurrentScrap;
  const room = attackerStaked + 1 - attackerCurrentScrap;
  if (room < 0) return 0;
  if (steal > room) steal = room;
  return Math.max(0, steal);
}

export interface RaidPrereqInput {
  attacker: { stats: CombatStats; attacks: number; consumables?: { focus?: number } };
  target: {
    stats: CombatStats;
    registrationTime?: number;
    lastBattle?: number;
    consumables?: { protection?: number; protection_times?: number[] };
  };
  now?: number;
}

export type RaidPrereqResult =
  | { ok: true; focusUsed: boolean }
  | { ok: false; reason:
      | "no-attacks"
      | "outgunned"
      | "target-shielded"
      | "target-warded"
      | "target-cooldown";
    };

/**
 * Validates the five raid prerequisites in order.
 * `focusUsed=true` means the attacker spent a Focus charm to bypass the
 * damage>defense gate; the caller is responsible for decrementing it.
 */
export function checkRaidPrereqs(input: RaidPrereqInput): RaidPrereqResult {
  const now = input.now ?? Date.now();
  const { attacker, target } = input;

  if (attacker.attacks <= 0) return { ok: false, reason: "no-attacks" };

  const hasFocus = (attacker.consumables?.focus ?? 0) > 0;
  const outgunned =
    (attacker.stats.damage ?? 0) <= (target.stats.defense ?? 0);
  if (outgunned && !hasFocus) return { ok: false, reason: "outgunned" };

  if (
    target.registrationTime &&
    now - target.registrationTime < NEW_PLAYER_SHIELD_MS
  ) {
    return { ok: false, reason: "target-shielded" };
  }

  const protectionTimes = target.consumables?.protection_times ?? [];
  if (protectionTimes.some((t) => t > now)) {
    return { ok: false, reason: "target-warded" };
  }

  if ((target.lastBattle ?? 0) + RAID_COOLDOWN_MS > now) {
    return { ok: false, reason: "target-cooldown" };
  }

  return { ok: true, focusUsed: outgunned && hasFocus };
}

export interface RaidResolutionInput {
  seed: string;
  attacker: {
    stats: CombatStats;
    currentScrap: number;
    staked: number;
    consumables?: { focus?: number };
  };
  target: {
    stats: CombatStats;
    currentScrap: number;
  };
  focusUsed: boolean;
}

export interface RaidResolution {
  dodged: boolean;
  stealPercent: number;
  stolen: number;
  attackerNewScrap: number;
  targetNewScrap: number;
}

/**
 * End-to-end roll → cap → apply. Pure: returns the new balances and the
 * raw roll so the caller can persist them to `battle_logs`.
 */
export function resolveRaid(input: RaidResolutionInput): RaidResolution {
  const { seed, attacker, target, focusUsed } = input;

  const dodged = focusUsed
    ? false
    : checkDodge({ stats: target.stats }, seed);

  if (dodged) {
    return {
      dodged: true,
      stealPercent: 0,
      stolen: 0,
      attackerNewScrap: attacker.currentScrap,
      targetNewScrap: target.currentScrap,
    };
  }

  const stealPercent = rollAttack({ stats: attacker.stats }, seed);
  const desired = (stealPercent / 100) * target.currentScrap;
  const stolen = capSteal(
    desired,
    target.currentScrap,
    attacker.currentScrap,
    attacker.staked,
  );

  return {
    dodged: false,
    stealPercent,
    stolen,
    attackerNewScrap: attacker.currentScrap + stolen,
    targetNewScrap: target.currentScrap - stolen,
  };
}
