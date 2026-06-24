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
