/**
 * Only place that touches the stake-unlocks collection.
 */
import { connectDatabase } from "../../config/database";
import { StakeUnlockModel } from "./models.server";

export interface UnlockSummary {
  amount: number;
  availableAt: number;
}

/** Looks up an unlock by its source `unstake` requestId (idempotency key). */
export async function findUnlockByRequestId(
  requestId: string,
): Promise<UnlockSummary | null> {
  await connectDatabase();
  const doc = await StakeUnlockModel.findOne({ requestId }).lean<{
    amount: number;
    availableAt: number;
  }>();
  return doc ? { amount: doc.amount, availableAt: doc.availableAt } : null;
}

/**
 * Inserts a pending unlock. Returns `false` when the requestId already exists
 * (dispatcher retry / race loss), `true` on a fresh insert.
 */
export async function insertUnlock(input: {
  requestId: string;
  wallet: string;
  amount: number;
  createdAt: number;
  availableAt: number;
}): Promise<boolean> {
  await connectDatabase();
  try {
    await StakeUnlockModel.create({
      ...input,
      claimed: false,
      claimedAt: null,
    });
    return true;
  } catch (err: unknown) {
    if ((err as { code?: number })?.code === 11000) return false;
    throw err;
  }
}

export interface MaturedUnlock {
  id: unknown;
  amount: number;
}

/** Lists all matured, unclaimed unlocks for a wallet. */
export async function findMaturedUnlocks(
  wallet: string,
  now: number,
): Promise<MaturedUnlock[]> {
  await connectDatabase();
  const rows = await StakeUnlockModel.find({
    wallet,
    claimed: false,
    availableAt: { $lte: now },
  })
    .select({ _id: 1, amount: 1 })
    .lean<{ _id: unknown; amount: number }[]>();
  return rows.map((r) => ({ id: r._id, amount: r.amount }));
}

/**
 * Atomically flips a single unlock to claimed. Returns `true` when this caller
 * won the race (so its amount should be credited), `false` otherwise.
 */
export async function claimUnlock(id: unknown, now: number): Promise<boolean> {
  await connectDatabase();
  const winner = await StakeUnlockModel.findOneAndUpdate(
    { _id: id, claimed: false },
    { $set: { claimed: true, claimedAt: now } },
    { new: true },
  ).lean();
  return Boolean(winner);
}

/** Returns the soonest future maturity time for a wallet, or null if none. */
export async function findNextUnlockAt(
  wallet: string,
  now: number,
): Promise<number | null> {
  await connectDatabase();
  const next = await StakeUnlockModel.findOne({
    wallet,
    claimed: false,
    availableAt: { $gt: now },
  })
    .sort({ availableAt: 1 })
    .select({ availableAt: 1 })
    .lean<{ availableAt: number }>();
  return next?.availableAt ?? null;
}
