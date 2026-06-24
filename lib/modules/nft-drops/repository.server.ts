/**
 * Only place that touches the nft-drops collection.
 */
import { connectDatabase } from "../../config/database";
import type { CrateRarity } from "../crates/logic";
import { NftDropModel } from "./model.server";

export async function insertNftDrop(doc: {
  requestId: string;
  item_number: number;
  name: string;
  rarity: CrateRarity;
  owner: string;
  source: "purchase" | "hunt-drop" | "forge";
}): Promise<void> {
  await connectDatabase();
  await NftDropModel.create(doc).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });
}
