/**
 * Only place that touches the crates collection.
 */
import { Types } from "mongoose";

import { connectDatabase } from "../config/database";
import type { CrateRarity } from "../nft/crate-loot";
import { CrateModel, type CrateDoc } from "./model.server";

export async function burnCrate(
  crateId: string,
  wallet: string,
): Promise<Pick<CrateDoc, "rarity"> | null> {
  await connectDatabase();
  return CrateModel.findOneAndUpdate(
    {
      _id: new Types.ObjectId(crateId),
      owner: wallet,
      burnt: false,
      "market.listed": false,
    } as Record<string, unknown>,
    { $set: { burnt: true, owner: null, equipped: false } },
    { new: true },
  ).lean<Pick<CrateDoc, "rarity">>();
}

export async function createCrate(doc: {
  item_number: number;
  name: string;
  rarity: CrateRarity;
  owner: string;
  image: string;
  source: "purchase" | "hunt-drop" | "forge";
}): Promise<void> {
  await connectDatabase();
  await CrateModel.create({
    ...doc,
    equipped: false,
    burnt: false,
    chainMint: null,
  });
}
