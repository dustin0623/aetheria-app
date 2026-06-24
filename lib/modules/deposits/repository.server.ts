/**
 * Only place that touches the deposits collection.
 *
 * Deposits are idempotent on the on-chain `signature` (unique index): a
 * duplicate insert is swallowed and reported so the caller can no-op.
 */
import { connectDatabase } from "../../config/database";
import { DepositModel, type DepositDoc } from "./model.server";

/**
 * Records a credited deposit. Returns `false` when the signature was already
 * stored (duplicate webhook delivery), `true` when freshly inserted.
 */
export async function insertDeposit(
  input: Pick<DepositDoc, "signature" | "wallet" | "token" | "amount">,
): Promise<boolean> {
  await connectDatabase();
  try {
    await DepositModel.create({
      signature: input.signature,
      wallet: input.wallet,
      token: input.token,
      amount: input.amount,
      creditedAt: Date.now(),
    });
    return true;
  } catch (err: unknown) {
    if ((err as { code?: number })?.code === 11000) return false;
    throw err;
  }
}
