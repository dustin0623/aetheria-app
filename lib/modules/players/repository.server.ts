/**
 * Only place that touches the players collection.
 */
import { connectDatabase } from "../../config/database";
import { PlayerModel } from "./model.server";
import type { PlayerDoc, PublicPlayerProfile } from "./types";

function toPublic(doc: PlayerDoc): PublicPlayerProfile {
  return {
    wallet: doc.wallet,
    username: doc.username,
    scrap: doc.scrap,
    biolumen: doc.biolumen,
    favor: doc.favor,
    level: doc.level,
    experience: doc.experience,
    stats: doc.stats,
    items: doc.items,
    boss_data: doc.boss_data,
    hiveEngineStake: doc.hiveEngineStake,
    accessRevoked: doc.accessRevoked,
  };
}

export async function findPlayerByWallet(
  wallet: string,
): Promise<PublicPlayerProfile | null> {
  await connectDatabase();
  const doc = await PlayerModel.findOne({ wallet }).lean<PlayerDoc>();
  return doc ? toPublic(doc) : null;
}

export async function findPlayerByUsername(
  usernameLower: string,
): Promise<PublicPlayerProfile | null> {
  await connectDatabase();
  const doc = await PlayerModel.findOne({ usernameLower }).lean<PlayerDoc>();
  return doc ? toPublic(doc) : null;
}

export async function createPlayer(input: {
  wallet: string;
  username: string;
}): Promise<PublicPlayerProfile> {
  await connectDatabase();
  const usernameLower = input.username.toLowerCase();
  const doc = await PlayerModel.create({
    wallet: input.wallet,
    username: input.username,
    usernameLower,
  });
  return toPublic(doc.toObject() as PlayerDoc);
}

/** Bumps `lastclaim` to now — used as a lightweight "last seen" on login. */
export async function touchLogin(wallet: string): Promise<void> {
  await connectDatabase();
  await PlayerModel.updateOne({ wallet }, { $set: { lastclaim: Date.now() } });
}


export async function setAccessRevoked(
  wallet: string,
  revoked: boolean,
): Promise<void> {
  await connectDatabase();
  await PlayerModel.updateOne({ wallet }, { $set: { accessRevoked: revoked } });
}

export async function debitPearl(
  wallet: string,
  amount: number,
): Promise<boolean> {
  await connectDatabase();
  // Atomic compare-and-swap: only debit if balance >= amount.
  const res = await PlayerModel.updateOne(
    { wallet, scrap: { $gte: amount } },
    { $inc: { scrap: -amount } },
  );
  return res.modifiedCount === 1;
}

export async function creditPearl(
  wallet: string,
  amount: number,
): Promise<void> {
  await connectDatabase();
  await PlayerModel.updateOne({ wallet }, { $inc: { scrap: amount } });
}

export async function listRecentlyActiveWallets(
  sinceMs: number,
  limit = 500,
): Promise<string[]> {
  await connectDatabase();
  const docs = await PlayerModel.find(
    { lastclaim: { $gte: sinceMs } },
    { wallet: 1, _id: 0 },
  )
    .limit(limit)
    .lean<{ wallet: string }[]>();
  return docs.map((d) => d.wallet);
}

/** Full player document read (lean). Returns null when no such wallet. */
export async function findPlayerDoc(
  wallet: string,
): Promise<PlayerDoc | null> {
  await connectDatabase();
  return PlayerModel.findOne({ wallet }).lean<PlayerDoc>();
}

// ── Raids (Phase 6) ────────────────────────────────────────────────────────

/**
 * Persists both sides of a resolved raid in a single atomic bulkWrite:
 * attacker spends 1 attack (and 1 focus if used), both balances are set, and
 * mining cooldowns settle.
 */
export async function applyRaidResolution(input: {
  attackerWallet: string;
  targetWallet: string;
  attackerNewScrap: number;
  targetNewScrap: number;
  now: number;
  focusUsed: boolean;
}): Promise<void> {
  await connectDatabase();
  await PlayerModel.bulkWrite([
    {
      updateOne: {
        filter: { wallet: input.attackerWallet },
        update: {
          $set: {
            scrap: input.attackerNewScrap,
            cooldown: input.now,
            lastregen: input.now,
          },
          $inc: {
            attacks: -1,
            ...(input.focusUsed ? { "consumables.focus": -1 } : {}),
          },
        },
      },
    },
    {
      updateOne: {
        filter: { wallet: input.targetWallet },
        update: {
          $set: {
            scrap: input.targetNewScrap,
            cooldown: input.now,
            lastBattle: input.now,
          },
        },
      },
    },
  ]);
}

// ── Abyssal Hunts (Phase 7) ────────────────────────────────────────────────

/**
 * Stage-1 hunt reservation for a trench the player has hunted before: atomic
 * cooldown check + biolumen debit + XP grant, bumping the existing boss_data
 * entry's lastBattle. Null = lost the race / cooldown not elapsed / not enough
 * biolumen.
 */
export async function reserveExistingTrenchHunt(input: {
  wallet: string;
  trench: string;
  biolumenCost: number;
  xpReward: number;
  now: number;
  cooldownMs: number;
}): Promise<PlayerDoc | null> {
  await connectDatabase();
  return PlayerModel.findOneAndUpdate(
    {
      wallet: input.wallet,
      biolumen: { $gte: input.biolumenCost },
      boss_data: {
        $elemMatch: {
          name: input.trench,
          lastBattle: { $lte: input.now - input.cooldownMs },
        },
      },
    },
    {
      $inc: { biolumen: -input.biolumenCost, experience: input.xpReward },
      $set: {
        last_upgrade_time: input.now,
        "boss_data.$.lastBattle": input.now,
      },
    },
    { new: true },
  ).lean<PlayerDoc>();
}

/**
 * Stage-1 hunt reservation for a trench the player has never hunted: same
 * atomic debit, but $push a fresh boss_data entry guarded so it can't double.
 */
export async function reserveNewTrenchHunt(input: {
  wallet: string;
  trench: string;
  biolumenCost: number;
  xpReward: number;
  now: number;
}): Promise<PlayerDoc | null> {
  await connectDatabase();
  return PlayerModel.findOneAndUpdate(
    {
      wallet: input.wallet,
      biolumen: { $gte: input.biolumenCost },
      "boss_data.name": { $ne: input.trench },
    },
    {
      $inc: { biolumen: -input.biolumenCost, experience: input.xpReward },
      $set: { last_upgrade_time: input.now },
      $push: {
        boss_data: { name: input.trench, level: 1, lastBattle: input.now },
      },
    },
    { new: true },
  ).lean<PlayerDoc>();
}

/** Increments a single player consumable counter (e.g. focus, protection). */
export async function incrementConsumable(
  wallet: string,
  type: string,
  amount: number,
): Promise<void> {
  await connectDatabase();
  await PlayerModel.updateOne(
    { wallet },
    { $inc: { [`consumables.${type}`]: amount } },
  );
}

// ── Staking (Phase 10) ─────────────────────────────────────────────────────

export interface PlayerBalances {
  scrap: number;
  hiveEngineStake: number;
  accessRevoked: boolean;
}

/** Lightweight balance + access read used by the staking events. */
export async function getPlayerBalances(
  wallet: string,
): Promise<PlayerBalances | null> {
  await connectDatabase();
  const doc = await PlayerModel.findOne({ wallet })
    .select({ scrap: 1, hiveEngineStake: 1, accessRevoked: 1, _id: 0 })
    .lean<PlayerBalances>();
  return doc ?? null;
}

/**
 * `stake`: atomically move `amount` from spendable scrap into the stake,
 * guarded by `scrap >= amount` and active access. Null = guard failed.
 */
export async function moveScrapToStake(
  wallet: string,
  amount: number,
): Promise<{ scrap: number; hiveEngineStake: number } | null> {
  await connectDatabase();
  return PlayerModel.findOneAndUpdate(
    { wallet, accessRevoked: false, scrap: { $gte: amount } },
    { $inc: { scrap: -amount, hiveEngineStake: amount, version: 1 } },
    { new: true },
  ).lean<{ scrap: number; hiveEngineStake: number }>();
}

/**
 * `unstake`: atomically debit the stake, guarded by `hiveEngineStake >= amount`
 * and active access. Null = guard failed.
 */
export async function debitStake(
  wallet: string,
  amount: number,
): Promise<{ scrap: number; hiveEngineStake: number } | null> {
  await connectDatabase();
  return PlayerModel.findOneAndUpdate(
    { wallet, accessRevoked: false, hiveEngineStake: { $gte: amount } },
    { $inc: { hiveEngineStake: -amount, version: 1 } },
    { new: true },
  ).lean<{ scrap: number; hiveEngineStake: number }>();
}

/** Refunds a stake debit (used when an unstake loses an idempotency race). */
export async function creditStake(
  wallet: string,
  amount: number,
): Promise<void> {
  await connectDatabase();
  await PlayerModel.updateOne(
    { wallet },
    { $inc: { hiveEngineStake: amount, version: 1 } },
  );
}

/** `claim-rewards`: credit matured stake back to spendable scrap. */
export async function creditScrapReturning(
  wallet: string,
  amount: number,
): Promise<{ scrap: number; hiveEngineStake: number } | null> {
  await connectDatabase();
  return PlayerModel.findOneAndUpdate(
    { wallet },
    { $inc: { scrap: amount, version: 1 } },
    { new: true },
  ).lean<{ scrap: number; hiveEngineStake: number }>();
}

// ── Leaderboard scoring reads (Phase 12) ───────────────────────────────────

export interface WalletScore {
  wallet: string;
  score: number;
}

/** Top wallets by raw engineering, excluding revoked accounts and zeros. */
export async function topWalletsByEngineering(
  limit: number,
): Promise<WalletScore[]> {
  await connectDatabase();
  const docs = await PlayerModel.find(
    { accessRevoked: { $ne: true } },
    { wallet: 1, engineering: 1, _id: 0 },
  )
    .sort({ engineering: -1 })
    .limit(limit)
    .lean<{ wallet: string; engineering: number }[]>();
  return docs
    .filter((d) => (d.engineering ?? 0) > 0)
    .map((d) => ({ wallet: d.wallet, score: d.engineering }));
}

/** Top wallets by combat power (damage + defense). */
export async function topWalletsByCombat(
  limit: number,
): Promise<WalletScore[]> {
  await connectDatabase();
  const docs = await PlayerModel.find(
    { accessRevoked: { $ne: true } },
    { wallet: 1, damage: 1, defense: 1, _id: 0 },
  ).lean<{ wallet: string; damage: number; defense: number }[]>();
  return docs
    .map((d) => ({ wallet: d.wallet, score: (d.damage ?? 0) + (d.defense ?? 0) }))
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Top wallets by current stake. */
export async function topWalletsByStake(
  limit: number,
): Promise<WalletScore[]> {
  await connectDatabase();
  const docs = await PlayerModel.find(
    { accessRevoked: { $ne: true }, hiveEngineStake: { $gt: 0 } },
    { wallet: 1, hiveEngineStake: 1, _id: 0 },
  )
    .sort({ hiveEngineStake: -1 })
    .limit(limit)
    .lean<{ wallet: string; hiveEngineStake: number }[]>();
  return docs.map((d) => ({ wallet: d.wallet, score: d.hiveEngineStake }));
}
