/**
 * Only place that touches the nft-mints collection.
 */
import { connectDatabase } from "../../config/database";
import type { AttributeSet, ItemRarity, ItemType } from "../crates/logic";
import { NftMintModel } from "./model.server";

export async function insertNftMint(doc: {
  requestId: string;
  item_number: number;
  id: number;
  type: ItemType;
  rarity: ItemRarity;
  owner: string;
  attributes: AttributeSet;
  edition: string;
  seed: string;
  roll: number;
}): Promise<void> {
  await connectDatabase();
  await NftMintModel.create(doc);
}
