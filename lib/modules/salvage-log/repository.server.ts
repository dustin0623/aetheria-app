/**
 * Only place that touches the salvage-log collection.
 */
import { connectDatabase } from "../../config/database";
import type { ItemRarity, ItemType } from "../crates/logic";
import { SalvageLogModel } from "./model.server";

export async function insertSalvageLog(doc: {
  requestId: string;
  wallet: string;
  item_number: number;
  rarity: ItemRarity;
  type: ItemType;
  value: number;
}): Promise<void> {
  await connectDatabase();
  await SalvageLogModel.create(doc);
}
