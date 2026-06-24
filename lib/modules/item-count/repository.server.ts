/**
 * Only place that touches the item-count collection.
 */
import { connectDatabase } from "../../config/database";
import { ItemCountModel } from "./model.server";

export async function nextItemNumber(): Promise<number> {
  await connectDatabase();
  const counter = await ItemCountModel.findOneAndUpdate(
    { supply: "total" },
    { $inc: { count: 1 } },
    { new: true, upsert: true },
  ).lean<{ count: number }>();
  return counter?.count ?? 1;
}

export async function ensureItemCounter(): Promise<void> {
  await connectDatabase();
  await ItemCountModel.updateOne(
    { supply: "total" },
    { $setOnInsert: { supply: "total", count: 0 } },
    { upsert: true },
  );
}
