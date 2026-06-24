/**
 * Only place that touches the marketplace-treasury collection (singleton
 * keyed 'fees'): the 5% marketplace fee skim accumulator.
 */
import { connectDatabase } from "../../config/database";
import { MarketplaceTreasuryModel } from "./models.server";

/** Drains the fee balance to 0 and returns the prior value (atomic). */
export async function drainMarketplaceTreasury(): Promise<number> {
  await connectDatabase();
  const prior = await MarketplaceTreasuryModel.findOneAndUpdate(
    { key: "fees" },
    { $set: { balance: 0 } },
    { upsert: true, returnDocument: "before" },
  ).lean<{ balance: number } | null>();
  return prior?.balance ?? 0;
}

/** Adds back an undistributed amount to the fee balance. */
export async function creditMarketplaceTreasury(amount: number): Promise<void> {
  if (!Number.isFinite(amount) || amount <= 0) return;
  await connectDatabase();
  await MarketplaceTreasuryModel.updateOne(
    { key: "fees" },
    { $setOnInsert: { key: "fees" }, $inc: { balance: amount } },
    { upsert: true },
  );
}

/**
 * Accrues a collected fee + lifetime stats. Used by `buy-item` when a sale
 * skims the marketplace fee.
 */
export async function accrueMarketplaceFee(input: {
  fee: number;
  volume: number;
}): Promise<void> {
  await connectDatabase();
  await MarketplaceTreasuryModel.updateOne(
    { key: "fees" },
    {
      $setOnInsert: { key: "fees" },
      $inc: {
        balance: input.fee,
        lifetimeFees: input.fee,
        lifetimeVolume: input.volume,
      },
    },
    { upsert: true },
  );
}
