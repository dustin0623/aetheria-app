/**
 * Event: hunt-boss (Phase 7)
 *
 * Abyssal Hunts (boss fights). One trench at a time, 4h cooldown per
 * trench, atomic via two-stage `findOneAndUpdate`:
 *   1. Try to update an existing `boss_data` entry whose `lastBattle`
 *      is older than `TRENCH_COOLDOWN_MS` — bumps it to `now`, debits
 *      biolumen, grants XP, resets mining decay. Single round-trip
 *      guarantees no double-spend even under concurrent requests.
 *   2. If no entry exists yet, $push a fresh `{name, level:1, lastBattle:now}`
 *      guarded by a `boss_data.name != trench` filter — same atomic
 *      guarantee for first-time hunts on a trench.
 *
 * Resolution (`resolveHunt`) is pure and deterministic from
 * `${requestId}@${serverTs}@${nonce}-boss`. Miss → shards upsert in
 * `shards`. Hit → consumable count $inc or crate $inc on the player
 * document (NFT mint flow lands in Phase 8). Every outcome is mirrored
 * to `hunt_logs` for replay/audit.
 */
import { connectDatabase } from "../../config/database";
import { HuntLogModel } from "../../modules/hunt-logs/model.server";
import {
  HUNT_XP_REWARD,
  TRENCH_COOLDOWN_MS,
  TRENCH_CONFIG,
  checkHuntPrereqs,
  isTrench,
  resolveDungeon,
  resolveHunt,
  type TrenchName,
} from "../../modules/hunts/logic";
import { PlayerModel } from "../../modules/players/model.server";
import { ShardModel } from "../../modules/shards/model.server";
import type { PlayerDoc } from "../../modules/players/types";

export interface HuntBossInput {
  requestId: string;
  wallet: string;
  /** Legacy v1: TerraCore trench name (e.g. "Tidewreck"). */
  trench?: string;
  /** Aetheria v2: dungeonId from DUNGEON_CATALOG. Takes precedence. */
  dungeonId?: string;
}

export type HuntBossResult =
  | {
      status: "ok";
      outcome: "hit" | "miss";
      rarity: string;
      shards: number;
      drop:
        | { kind: "consumable"; rarity: string; type: string }
        | { kind: "crate"; rarity: string }
        | null;
      biolumenSpent: number;
      experienceAwarded: number;
      trench: TrenchName;
      dungeonId?: string;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-trench" }
  | { status: "invalid-dungeon" }
  | {
      status: "rejected";
      reason: "level-gate" | "insufficient-biolumen" | "trench-cooldown" | "favor-gate";
      detail?: { required?: number; have?: number; readyAt?: number };
    };

export async function execute(input: HuntBossInput): Promise<HuntBossResult> {
  // Resolve trench + favorGate from either dungeonId (v2) or trench (v1).
  let trench: TrenchName;
  let favorGate = 0;
  let dungeonId: string | undefined;

  if (input.dungeonId) {
    const dungeon = resolveDungeon(input.dungeonId);
    if (!dungeon) return { status: "invalid-dungeon" };
    trench = dungeon.trench;
    favorGate = dungeon.favorGate;
    dungeonId = dungeon.id;
  } else {
    if (!input.trench || !isTrench(input.trench)) return { status: "invalid-trench" };
    trench = input.trench as TrenchName;
  }
  const cfg = TRENCH_CONFIG[trench];

  await connectDatabase();

  const player = await PlayerModel.findOne({
    wallet: input.wallet,
  }).lean<PlayerDoc>();
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const existing = (player.boss_data ?? []).find((b) => b.name === trench);
  const trenchLastBattle = existing?.lastBattle ?? 0;

  const prereq = checkHuntPrereqs({
    trench,
    player: {
      level: player.level ?? 1,
      biolumen: player.biolumen ?? 0,
      favor: player.favor ?? 0,
    },
    trenchLastBattle,
    favorGate,
  });
  if (!prereq.ok) {
    return {
      status: "rejected",
      reason: prereq.reason,
      detail: prereq.detail,
    };
  }

  const now = Date.now();
  const nonce = Math.floor(Math.random() * 1_000_000);
  const seed = `${input.requestId}@${now}@${nonce}`;

  // Stage 1: atomic cooldown reservation. Filter on biolumen + cooldown
  // expiry so concurrent hunts at the same moment cannot both succeed.
  let reserved = null as PlayerDoc | null;

  if (existing) {
    reserved = await PlayerModel.findOneAndUpdate(
      {
        wallet: input.wallet,
        biolumen: { $gte: cfg.biolumen },
        boss_data: {
          $elemMatch: {
            name: trench,
            lastBattle: { $lte: now - TRENCH_COOLDOWN_MS },
          },
        },
      },
      {
        $inc: {
          biolumen: -cfg.biolumen,
          experience: HUNT_XP_REWARD,
        },
        $set: {
          last_upgrade_time: now,
          "boss_data.$.lastBattle": now,
        },
      },
      { new: true },
    ).lean<PlayerDoc>();
  } else {
    reserved = await PlayerModel.findOneAndUpdate(
      {
        wallet: input.wallet,
        biolumen: { $gte: cfg.biolumen },
        "boss_data.name": { $ne: trench },
      },
      {
        $inc: {
          biolumen: -cfg.biolumen,
          experience: HUNT_XP_REWARD,
        },
        $set: { last_upgrade_time: now },
        $push: {
          boss_data: { name: trench, level: 1, lastBattle: now },
        },
      },
      { new: true },
    ).lean<PlayerDoc>();
  }

  if (!reserved) {
    // Lost the race or biolumen drifted below cost between read and write.
    return {
      status: "rejected",
      reason: "trench-cooldown",
      detail: { readyAt: trenchLastBattle + TRENCH_COOLDOWN_MS },
    };
  }

  const outcome = resolveHunt({
    seed,
    trench,
    luck: reserved.stats?.luck ?? 0,
  });

  let dropPayload:
    | { kind: "consumable"; rarity: string; type: string }
    | { kind: "crate"; rarity: string }
    | null = null;
  let shardsAwarded = 0;
  let rarityLabel = "";

  if (outcome.kind === "miss") {
    rarityLabel = outcome.rarity;
    shardsAwarded = outcome.shards;
    await ShardModel.updateOne(
      { wallet: input.wallet, type: `${outcome.rarity}_shards` },
      { $inc: { amount: outcome.shards } },
      { upsert: true },
    );
  } else {
    rarityLabel = outcome.drop.rarity;
    dropPayload = outcome.drop;
    if (outcome.drop.kind === "consumable") {
      // Only `protection` and `focus` map to existing player-doc counters
      // today. Everything else lands in the broader inventory in Phase 8;
      // for now we record the audit row and let the NFT flow pick it up.
      if (
        outcome.drop.type === "focus" ||
        outcome.drop.type === "protection"
      ) {
        await PlayerModel.updateOne(
          { wallet: input.wallet },
          { $inc: { [`consumables.${outcome.drop.type}`]: 1 } },
        );
      }
    }
    // Crates: counted in `hunt_logs`; crate inventory + open flow ships
    // alongside the NFT pipeline in Phase 8.
  }

  await HuntLogModel.create({
    requestId: input.requestId,
    wallet: input.wallet,
    trench,
    seed,
    serverTimestamp: now,
    nonce,
    outcome: outcome.kind,
    rarity: rarityLabel,
    shards: shardsAwarded,
    dropKind: dropPayload?.kind ?? null,
    consumableType:
      dropPayload?.kind === "consumable" ? dropPayload.type : null,
    biolumenSpent: cfg.biolumen,
    experienceAwarded: HUNT_XP_REWARD,
  });

  return {
    status: "ok",
    outcome: outcome.kind,
    rarity: rarityLabel,
    shards: shardsAwarded,
    drop: dropPayload,
    biolumenSpent: cfg.biolumen,
    experienceAwarded: HUNT_XP_REWARD,
    trench,
    ...(dungeonId ? { dungeonId } : {}),
  };
}
