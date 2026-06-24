/**
 * Only place that touches the revenue-treasury collection.
 */
import { connectDatabase } from "../../config/database";
import { RevenueTreasuryModel, type RevenueSource } from "./model.server";

/**
 * Atomically drain a revenue source's balance, returning the prior value.
 */
export async function drainRevenueSource(
  key: RevenueSource,
): Promise<number> {
  await connectDatabase();
  const prior = await RevenueTreasuryModel.findOneAndUpdate(
    { key },
    { $set: { balance: 0 } },
    { upsert: true, returnDocument: "before" },
  ).lean<{ balance: number } | null>();
  return prior?.balance ?? 0;
}

/** Credit a revenue source. Called by handlers (chest buys, marketplace fees, …). */
export async function creditRevenue(
  key: RevenueSource,
  amount: number,
): Promise<void> {
  if (!Number.isFinite(amount) || amount <= 0) return;
  await connectDatabase();
  await RevenueTreasuryModel.updateOne(
    { key },
    {
      $setOnInsert: { key },
      $inc: { balance: amount, lifetime: amount },
    },
    { upsert: true },
  );
}
