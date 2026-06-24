/**
 * Only place that touches the items collection.
 */
import { Types } from "mongoose";

import { connectDatabase } from "../../config/database";
import type { AttributeSet, ItemRarity, ItemType } from "../crates/logic";
import { ItemModel, type ItemDoc } from "./model.server";

export async function countItemsById(id: number): Promise<number> {
  await connectDatabase();
  return ItemModel.countDocuments({ id });
}

export async function findItemForEquip(
  itemId: string,
  wallet: string,
): Promise<Pick<
  ItemDoc,
  | "item_number"
  | "id"
  | "type"
  | "rarity"
  | "salvaged"
  | "burnt"
  | "equipped"
  | "level"
  | "market"
  | "attributes"
> | null> {
  await connectDatabase();
  return ItemModel.findOne({
    _id: new Types.ObjectId(itemId),
    owner: wallet,
  }).lean<
    Pick<
      ItemDoc,
      | "item_number"
      | "id"
      | "type"
      | "rarity"
      | "salvaged"
      | "burnt"
      | "equipped"
      | "level"
      | "market"
      | "attributes"
    >
  >();
}

export async function findItemForSalvage(
  itemId: string,
  wallet: string,
): Promise<Pick<
  ItemDoc,
  "item_number" | "rarity" | "type" | "attributes"
> | null> {
  await connectDatabase();
  return ItemModel.findOneAndUpdate(
    {
      _id: new Types.ObjectId(itemId),
      owner: wallet,
      equipped: false,
      salvaged: false,
      "market.listed": false,
    } as Record<string, unknown>,
    { $set: { salvaged: true, owner: null, equipped: false } },
    { new: true },
  ).lean<Pick<ItemDoc, "item_number" | "rarity" | "type" | "attributes">>();
}

export async function findItemForUnequip(
  itemId: string,
  wallet: string,
): Promise<Pick<ItemDoc, "item_number" | "type" | "equipped"> | null> {
  await connectDatabase();
  return ItemModel.findOne({
    _id: new Types.ObjectId(itemId),
    owner: wallet,
  }).lean<Pick<ItemDoc, "item_number" | "type" | "equipped">>();
}

/** Flips equipped=false on the item that was previously in the slot. */
export async function unequipItemByNumber(
  item_number: number,
): Promise<void> {
  await connectDatabase();
  await ItemModel.updateOne(
    { item_number },
    { $set: { equipped: false }, $inc: { version: 1 } },
  );
}

export async function setItemEquipped(
  itemId: string,
  equipped: boolean,
): Promise<void> {
  await connectDatabase();
  await ItemModel.updateOne(
    { _id: new Types.ObjectId(itemId) },
    { $set: { equipped }, $inc: { version: 1 } },
  );
}

export async function createItem(doc: {
  item_number: number;
  id: number;
  name: string;
  edition: string;
  print: number;
  max_supply: number;
  description: string;
  image: string | null;
  owner: string;
  type: ItemType;
  rarity: ItemRarity;
  attributes: AttributeSet;
}): Promise<void> {
  await connectDatabase();
  await ItemModel.create({
    ...doc,
    equipped: false,
    burnt: false,
    salvaged: false,
    chainMint: null,
    level: 1,
    version: 1,
  });
}

// ── Marketplace item listing helpers ─────────────────────────────────────────

export async function findItemListing(
  filter: Record<string, unknown>,
): Promise<{
  owner: string | null;
  market: { listed: boolean; price: number; seller: string | null };
  item_number: number;
} | null> {
  await connectDatabase();
  return ItemModel.findOne(filter).lean<{
    owner: string | null;
    market: { listed: boolean; price: number; seller: string | null };
    item_number: number;
  }>();
}

export async function claimItemListing(
  filter: Record<string, unknown>,
  buyerWallet: string,
  now: number,
): Promise<{ item_number: number } | null> {
  await connectDatabase();
  return ItemModel.findOneAndUpdate(
    filter,
    {
      $set: {
        owner: buyerWallet,
        equipped: false,
        "market.listed": false,
        "market.price": 0,
        "market.seller": null,
        "market.sold": now,
      },
      $inc: { version: 1 },
    },
    { new: true },
  ).lean<{ item_number: number }>();
}

export async function rollbackItemListing(
  filter: Record<string, unknown>,
  seller: string,
  price: number,
): Promise<void> {
  await connectDatabase();
  await ItemModel.updateOne(filter, {
    $set: {
      owner: seller,
      "market.listed": true,
      "market.price": price,
      "market.seller": seller,
      "market.sold": 0,
    },
    $inc: { version: 1 },
  });
}

export async function delistItem(
  filter: Record<string, unknown>,
  wallet: string,
): Promise<{ item_number: number } | null> {
  await connectDatabase();
  return ItemModel.findOneAndUpdate(
    { ...filter, owner: wallet, "market.listed": true } as Record<
      string,
      unknown
    >,
    {
      $set: {
        "market.listed": false,
        "market.price": 0,
        "market.seller": null,
        "market.created": 0,
      },
      $inc: { version: 1 },
    },
    { new: true },
  ).lean<{ item_number: number }>();
}

export async function listItem(
  filter: Record<string, unknown>,
  wallet: string,
  unitPrice: number,
  now: number,
): Promise<{ item_number: number } | null> {
  await connectDatabase();
  return ItemModel.findOneAndUpdate(
    {
      ...filter,
      owner: wallet,
      equipped: false,
      salvaged: false,
      burnt: false,
      "market.listed": false,
    } as Record<string, unknown>,
    {
      $set: {
        "market.listed": true,
        "market.price": unitPrice,
        "market.seller": wallet,
        "market.created": now,
      },
      $inc: { version: 1 },
    },
    { new: true },
  ).lean<{ item_number: number }>();
}

export async function findRawItemListing(
  filter: Record<string, unknown>,
  wallet: string,
): Promise<{
  equipped: boolean;
  salvaged: boolean;
  market: { listed: boolean };
} | null> {
  await connectDatabase();
  return ItemModel.findOne({
    ...filter,
    owner: wallet,
  }).lean<{
    equipped: boolean;
    salvaged: boolean;
    market: { listed: boolean };
  }>();
}
