/**
 * Only place that touches the revenue-treasury collection.
 *
 * Handlers credit a per-source singleton accumulator (chest / marketplace /
 * registration); the lb-rewards worker drains it each cycle.
 */
import { connectDatabase } from "../../config/database";
import { RevenueTreasuryModel, type RevenueSource } from "./models.server";

/**
 * Atomically drain a revenue source's balance, returning the prior value.
 * Uses `returnDocument: 'before'` so concurrent debits credited mid-drain
 * stay in the post-drain balance for the next cycle.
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
