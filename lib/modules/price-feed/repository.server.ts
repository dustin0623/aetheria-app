/**
 * Only place that touches the price-feed collection.
 */
import { connectDatabase } from "../../config/database";
import { PriceFeedModel } from "./model.server";

export async function findLivePriceFeed(): Promise<{
  price: number;
  scrap_usd: number;
} | null> {
  await connectDatabase();
  return PriceFeedModel.findOne({ key: "live" }).lean<{
    price: number;
    scrap_usd: number;
  }>();
}

export async function ensurePriceFeed(): Promise<void> {
  await connectDatabase();
  await PriceFeedModel.updateOne(
    { key: "live" },
    { $setOnInsert: { key: "live", price: 1000, scrap_usd: 0.0001 } },
    { upsert: true },
  );
}
