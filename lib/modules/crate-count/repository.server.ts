/**
 * Only place that touches the crate-count collection.
 */
import { connectDatabase } from "../../config/database";
import { CrateCountModel } from "./model.server";

export async function nextCrateNumber(): Promise<number> {
  await connectDatabase();
  const counter = await CrateCountModel.findOneAndUpdate(
    { supply: "total" },
    { $inc: { count: 1 } },
    { new: true, upsert: true },
  ).lean<{ count: number }>();
  return counter?.count ?? 1;
}

export async function ensureCrateCounter(): Promise<void> {
  await connectDatabase();
  await CrateCountModel.updateOne(
    { supply: "total" },
    { $setOnInsert: { supply: "total", count: 0 } },
    { upsert: true },
  );
}
