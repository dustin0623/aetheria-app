/**
 * Event: raid-player (Phase 6)
 *
 * PvP raid resolution. Reads both players, validates the five prereqs,
 * rolls a deterministic seed (requestId@serverTimestamp@nonce), applies
 * the resolution via Mongo `bulkWrite` so both sides update atomically,
 * and inserts an immutable `battle_logs` row keyed by `requestId`.
 *
 * No on-chain call: PEARL never leaves Mongo for a raid.
 */
import { connectDatabase } from "../../config/database";
import { BattleLogModel } from "../../modules/battle-logs/model.server";
import {
  checkRaidPrereqs,
  resolveRaid,
} from "../../modules/combat/logic";
import { computeCurrentPearl } from "../../modules/mining/logic";
import { PlayerModel } from "../../modules/players/model.server";
import type { PlayerDoc } from "../../modules/players/types";

export interface RaidPlayerInput {
  requestId: string;
  attackerWallet: string;
  targetWallet: string;
}

export type RaidPlayerResult =
  | {
      status: "ok";
      dodged: boolean;
      stolen: number;
      stealPercent: number;
      attackerNewScrap: number;
      targetNewScrap: number;
      focusUsed: boolean;
    }
  | { status: "unknown-attacker" }
  | { status: "unknown-target" }
  | { status: "access-revoked" }
  | { status: "self-target" }
  | {
      status: "rejected";
      reason:
        | "no-attacks"
        | "outgunned"
        | "target-shielded"
        | "target-warded"
        | "target-cooldown";
    };

function settledScrap(doc: PlayerDoc): number {
  return computeCurrentPearl({
    stats: { engineering: doc.stats?.engineering ?? 0 },
    last_upgrade_time: doc.last_upgrade_time,
    scrap: doc.scrap,
    cooldown: doc.cooldown,
    hiveEngineStake: doc.hiveEngineStake,
  });
}

export async function execute(
  input: RaidPlayerInput,
): Promise<RaidPlayerResult> {
  if (input.attackerWallet === input.targetWallet) {
    return { status: "self-target" };
  }

  await connectDatabase();

  const [attacker, target] = await Promise.all([
    PlayerModel.findOne({ wallet: input.attackerWallet }).lean<PlayerDoc>(),
    PlayerModel.findOne({ wallet: input.targetWallet }).lean<PlayerDoc>(),
  ]);

  if (!attacker) return { status: "unknown-attacker" };
  if (!target) return { status: "unknown-target" };
  if (attacker.accessRevoked) return { status: "access-revoked" };

  const prereq = checkRaidPrereqs({
    attacker: {
      stats: {
        damage: attacker.stats?.damage ?? 0,
        defense: attacker.stats?.defense ?? 0,
        crit: attacker.stats?.crit ?? 0,
        dodge: attacker.stats?.dodge ?? 0,
      },
      attacks: attacker.attacks ?? 0,
      consumables: { focus: attacker.consumables?.focus ?? 0 },
    },
    target: {
      stats: {
        damage: target.stats?.damage ?? 0,
        defense: target.stats?.defense ?? 0,
        crit: target.stats?.crit ?? 0,
        dodge: target.stats?.dodge ?? 0,
      },
      registrationTime: target.registrationTime,
      lastBattle: target.lastBattle,
      consumables: {
        protection: target.consumables?.protection ?? 0,
        protection_times: target.consumables?.protection_times ?? [],
      },
    },
  });

  if (!prereq.ok) return { status: "rejected", reason: prereq.reason };

  const serverTimestamp = Date.now();
  const nonce = Math.floor(Math.random() * 1_000_000);
  const seed = `${input.requestId}@${serverTimestamp}@${nonce}`;

  const attackerScrap = settledScrap(attacker);
  const targetScrap = settledScrap(target);

  const resolution = resolveRaid({
    seed,
    attacker: {
      stats: {
        damage: attacker.stats?.damage ?? 0,
        defense: attacker.stats?.defense ?? 0,
        crit: attacker.stats?.crit ?? 0,
        dodge: attacker.stats?.dodge ?? 0,
      },
      currentScrap: attackerScrap,
      staked: attacker.hiveEngineStake ?? 0,
      consumables: { focus: attacker.consumables?.focus ?? 0 },
    },
    target: {
      stats: {
        damage: target.stats?.damage ?? 0,
        defense: target.stats?.defense ?? 0,
        crit: target.stats?.crit ?? 0,
        dodge: target.stats?.dodge ?? 0,
      },
      currentScrap: targetScrap,
    },
    focusUsed: prereq.focusUsed,
  });

  // Persist both sides in a single atomic bulkWrite.
  // - Attacker: spend 1 attack, set new scrap, settle mining cooldown,
  //   decrement focus if used.
  // - Target: set new scrap (settles their mining too), bump lastBattle.
  const now = serverTimestamp;
  await PlayerModel.bulkWrite([
    {
      updateOne: {
        filter: { wallet: input.attackerWallet },
        update: {
          $set: {
            scrap: resolution.attackerNewScrap,
            cooldown: now,
            lastregen: now,
          },
          $inc: {
            attacks: -1,
            ...(prereq.focusUsed ? { "consumables.focus": -1 } : {}),
          },
        },
      },
    },
    {
      updateOne: {
        filter: { wallet: input.targetWallet },
        update: {
          $set: {
            scrap: resolution.targetNewScrap,
            cooldown: now,
            lastBattle: now,
          },
        },
      },
    },
  ]);

  await BattleLogModel.create({
    requestId: input.requestId,
    attackerWallet: input.attackerWallet,
    targetWallet: input.targetWallet,
    seed,
    serverTimestamp,
    nonce,
    dodged: resolution.dodged,
    stealPercent: resolution.stealPercent,
    stolen: resolution.stolen,
    attackerScrapBefore: attackerScrap,
    attackerScrapAfter: resolution.attackerNewScrap,
    targetScrapBefore: targetScrap,
    targetScrapAfter: resolution.targetNewScrap,
    focusUsed: prereq.focusUsed,
  });

  return {
    status: "ok",
    dodged: resolution.dodged,
    stolen: resolution.stolen,
    stealPercent: resolution.stealPercent,
    attackerNewScrap: resolution.attackerNewScrap,
    targetNewScrap: resolution.targetNewScrap,
    focusUsed: prereq.focusUsed,
  };
}
