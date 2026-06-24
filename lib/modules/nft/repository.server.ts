/**
 * Only place that touches the NFT collections:
 *   item-templates, items, item-count, crate-count, crates,
 *   nft-mints, nft-drops, salvage-log, price-feed.
 */
import { Types } from "mongoose";

import { connectDatabase } from "../../config/database";
import type { CrateRarity, ItemRarity, ItemType } from "../crates/logic";
import type { AttributeSet } from "../crates/logic";
import {
  CrateCountModel,
  CrateModel,
  ItemCountModel,
  ItemModel,
  ItemTemplateModel,
  NftDropModel,
  NftMintModel,
  PriceFeedModel,
  SalvageLogModel,
  type CrateDoc,
  type ItemDoc,
  type ItemTemplateDoc,
  type PriceFeedDoc,
} from "./models.server";

// ── PriceFeed ──────────────────────────────────────────────────────────────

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

// ── ItemTemplate ───────────────────────────────────────────────────────────

export async function findItemTemplateById(
  id: number,
): Promise<Pick<
  ItemTemplateDoc,
  "id" | "name" | "description" | "image" | "edition" | "max_supply"
> | null> {
  await connectDatabase();
  return ItemTemplateModel.findOne({ id }).lean<
    Pick<
      ItemTemplateDoc,
      "id" | "name" | "description" | "image" | "edition" | "max_supply"
    >
  >();
}

export async function countItemTemplates(): Promise<number> {
  await connectDatabase();
  return ItemTemplateModel.estimatedDocumentCount();
}

export async function upsertItemTemplates(
  templates: Array<{
    id: number;
    name: string;
    type: ItemType;
    edition: string;
    max_supply: number;
    description: string;
    image: string | null;
  }>,
): Promise<{ upserted: number }> {
  await connectDatabase();
  const ops = templates.map((tpl) => ({
    updateOne: {
      filter: { id: tpl.id },
      update: {
        $set: {
          name: tpl.name,
          type: tpl.type,
          edition: tpl.edition,
          max_supply: tpl.max_supply,
          description: tpl.description,
          image: tpl.image,
        },
        $setOnInsert: {
          id: tpl.id,
          attributes: {
            damage: 0,
            defense: 0,
            engineering: 0,
            dodge: 0,
            crit: 0,
            luck: 0,
          },
        },
      },
      upsert: true,
    },
  }));
  const res = await ItemTemplateModel.bulkWrite(ops, { ordered: false });
  return { upserted: res.upsertedCount ?? 0 };
}

// ── Item ───────────────────────────────────────────────────────────────────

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

// ── Counters (item-count / crate-count) ───────────────────────────────────

export async function nextItemNumber(): Promise<number> {
  await connectDatabase();
  const counter = await ItemCountModel.findOneAndUpdate(
    { supply: "total" },
    { $inc: { count: 1 } },
    { new: true, upsert: true },
  ).lean<{ count: number }>();
  return counter?.count ?? 1;
}

export async function nextCrateNumber(): Promise<number> {
  await connectDatabase();
  const counter = await CrateCountModel.findOneAndUpdate(
    { supply: "total" },
    { $inc: { count: 1 } },
    { new: true, upsert: true },
  ).lean<{ count: number }>();
  return counter?.count ?? 1;
}

export async function ensureCounters(): Promise<void> {
  await connectDatabase();
  await Promise.all([
    ItemCountModel.updateOne(
      { supply: "total" },
      { $setOnInsert: { supply: "total", count: 0 } },
      { upsert: true },
    ),
    CrateCountModel.updateOne(
      { supply: "total" },
      { $setOnInsert: { supply: "total", count: 0 } },
      { upsert: true },
    ),
  ]);
}

// ── Crate ──────────────────────────────────────────────────────────────────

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

// ── NftMint ────────────────────────────────────────────────────────────────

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

// ── NftDrop ────────────────────────────────────────────────────────────────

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

// ── SalvageLog ─────────────────────────────────────────────────────────────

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

// ── Marketplace item listing helpers ──────────────────────────────────────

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
