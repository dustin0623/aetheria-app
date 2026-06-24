/**
 * BIOLUMEN repository.
 *
 * BIOLUMEN is an in-game-only resource (no SPL mint). It lives entirely on
 * `players.biolumen` and is the sole currency for Abyssal Hunts. It is
 * produced only by salvaging items.
 *
 * All BIOLUMEN mutations MUST go through this module so the no-on-chain
 * invariant is preserved.
 */
import { PlayerModel } from "../players/model.server";

export async function getBiolumen(wallet: string): Promise<number> {
  const p = await PlayerModel.findOne({ wallet }, { biolumen: 1 }).lean();
  return p?.biolumen ?? 0;
}

/** Credit BIOLUMEN (e.g. salvage rewards). Returns the new balance. */
export async function creditBiolumen(
  wallet: string,
  amount: number,
): Promise<number> {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`Invalid BIOLUMEN credit amount: ${amount}`);
  }
  const updated = await PlayerModel.findOneAndUpdate(
    { wallet },
    { $inc: { biolumen: amount } },
    { new: true, projection: { biolumen: 1 } },
  ).lean();
  if (!updated) throw new Error(`Player not found: ${wallet}`);
  return updated.biolumen ?? 0;
}

/**
 * Atomically debit BIOLUMEN (e.g. starting an Abyssal Hunt). Refuses to
 * go negative — returns `null` when the player lacks the funds, otherwise
 * returns the new balance.
 */
export async function debitBiolumen(
  wallet: string,
  amount: number,
): Promise<number | null> {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`Invalid BIOLUMEN debit amount: ${amount}`);
  }
  const updated = await PlayerModel.findOneAndUpdate(
    { wallet, biolumen: { $gte: amount } },
    { $inc: { biolumen: -amount } },
    { new: true, projection: { biolumen: 1 } },
  ).lean();
  return updated ? (updated.biolumen ?? 0) : null;
}
