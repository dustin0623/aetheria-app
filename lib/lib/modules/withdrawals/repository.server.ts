import { connectDatabase } from "../../config/database";
import { WithdrawalModel, type WithdrawalDoc } from "./model.server";

export async function createPendingWithdrawal(
  input: Pick<WithdrawalDoc, "wallet" | "token" | "amount" | "destination" | "nonce">,
): Promise<WithdrawalDoc | null> {
  await connectDatabase();
  try {
    const doc = await WithdrawalModel.create({ ...input, status: "pending" });
    return doc.toObject() as WithdrawalDoc;
  } catch (err: unknown) {
    // Duplicate (wallet, nonce) → idempotent no-op
    if ((err as { code?: number })?.code === 11000) return null;
    throw err;
  }
}

export async function markWithdrawalSent(
  id: string,
  signature: string,
): Promise<void> {
  await connectDatabase();
  await WithdrawalModel.updateOne(
    { _id: id },
    { $set: { status: "sent", signature, sentAt: Date.now() } },
  );
}

export async function markWithdrawalFailed(
  id: string,
  error: string,
): Promise<void> {
  await connectDatabase();
  await WithdrawalModel.updateOne(
    { _id: id },
    { $set: { status: "failed", error } },
  );
}

export async function markWithdrawalRefunded(id: string): Promise<void> {
  await connectDatabase();
  await WithdrawalModel.updateOne({ _id: id }, { $set: { status: "refunded" } });
}

export async function countRecentWithdrawals(
  wallet: string,
  windowMs: number,
): Promise<number> {
  await connectDatabase();
  return WithdrawalModel.countDocuments({
    wallet,
    createdAt: { $gte: Date.now() - windowMs },
  });
}
