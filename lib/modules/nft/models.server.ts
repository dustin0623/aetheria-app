/**
 * Phase 8 — NFT Mongo collections.
 *
 * MongoDB is the source of truth for game state. On-chain mints
 * (Bubblegum compressed chests, Metaplex item NFTs) will hang off
 * these documents in a later sub-phase — keep mint-address slots
 * `chainMint` so the chain integration can populate them without
 * a migration.
 *
 *   item-templates  — base definitions, loaded from `templates.ts` at boot
 *   items           — minted item instances (per-player, rolled attrs)
 *   item-count      — global mint counter ({ supply: 'total', count })
 *   crates          — unopened Sealed Chests
 *   crate-count     — global crate counter
 *   nft-mints       — audit log of every item mint
 *   nft-drops       — audit log of every chest drop / purchase
 *   salvage-log     — audit log of every salvage
 *   price-feed      — chest price oracle ({ key: 'live', ... })
 */
import mongoose, { Schema, type Model } from "mongoose";
import type { AttributeSet, CrateRarity, ItemRarity, ItemType } from "../crates/logic";

const ATTR_SCHEMA = {
  damage: { type: Number, default: 0 },
  defense: { type: Number, default: 0 },
  engineering: { type: Number, default: 0 },
  dodge: { type: Number, default: 0 },
  crit: { type: Number, default: 0 },
  luck: { type: Number, default: 0 },
};

const MARKET_SCHEMA = {
  listed: { type: Boolean, default: false },
  price: { type: Number, default: 0 },
  seller: { type: String, default: null },
  created: { type: Number, default: 0 },
  expires: { type: Number, default: 0 },
  sold: { type: Number, default: 0 },
};

// ---------- item-templates ----------
export interface ItemTemplateDoc {
  id: number;
  name: string;
  type: ItemType;
  edition: string;
  max_supply: number;
  description: string;
  image: string | null;
  attributes: AttributeSet;
}

const ItemTemplateSchema = new Schema<ItemTemplateDoc>(
  {
    id: { type: Number, required: true },
    name: { type: String, required: true },
    type: { type: String, required: true },
    edition: { type: String, default: "Genesis" },
    max_supply: { type: Number, default: 10000 },
    description: { type: String, default: "" },
    image: { type: String, default: null },
    attributes: { type: ATTR_SCHEMA, default: () => ({}) },
  },
  { collection: "item-templates", timestamps: true },
);
ItemTemplateSchema.index({ id: 1 }, { unique: true });
ItemTemplateSchema.index({ type: 1 });

export const ItemTemplateModel: Model<ItemTemplateDoc> =
  (mongoose.models.ItemTemplate as Model<ItemTemplateDoc>) ||
  mongoose.model<ItemTemplateDoc>("ItemTemplate", ItemTemplateSchema);

// ---------- items ----------
export interface ItemDoc {
  item_number: number;
  id: number;
  name: string;
  edition: string;
  print: number;
  max_supply: number;
  description: string;
  image: string | null;
  owner: string | null;
  type: ItemType;
  rarity: ItemRarity;
  equipped: boolean;
  burnt: boolean;
  salvaged: boolean;
  attributes: AttributeSet;
  market: typeof MARKET_SCHEMA;
  /** Reserved for Metaplex mint address once on-chain mint lands. */
  chainMint: string | null;
  level: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const ItemSchema = new Schema<ItemDoc>(
  {
    item_number: { type: Number, required: true },
    id: { type: Number, required: true },
    name: { type: String, required: true },
    edition: { type: String, default: "Genesis" },
    print: { type: Number, required: true },
    max_supply: { type: Number, default: 10000 },
    description: { type: String, default: "" },
    image: { type: String, default: null },
    owner: { type: String, default: null },
    type: { type: String, required: true },
    rarity: { type: String, required: true },
    equipped: { type: Boolean, default: false },
    burnt: { type: Boolean, default: false },
    salvaged: { type: Boolean, default: false },
    attributes: { type: ATTR_SCHEMA, default: () => ({}) },
    market: { type: MARKET_SCHEMA, default: () => ({}) },
    chainMint: { type: String, default: null },
    level: { type: Number, default: 1 },
    version: { type: Number, default: 1 },
  },
  { collection: "items", timestamps: true },
);
ItemSchema.index({ item_number: 1 }, { unique: true });
ItemSchema.index({ owner: 1, equipped: 1 });
ItemSchema.index({ id: 1 });

export const ItemModel: Model<ItemDoc> =
  (mongoose.models.Item as Model<ItemDoc>) ||
  mongoose.model<ItemDoc>("Item", ItemSchema);

// ---------- counters ----------
export interface CounterDoc {
  supply: string;
  count: number;
}

const ItemCountSchema = new Schema<CounterDoc>(
  {
    supply: { type: String, required: true },
    count: { type: Number, default: 0 },
  },
  { collection: "item-count", timestamps: false },
);
ItemCountSchema.index({ supply: 1 }, { unique: true });

export const ItemCountModel: Model<CounterDoc> =
  (mongoose.models.ItemCount as Model<CounterDoc>) ||
  mongoose.model<CounterDoc>("ItemCount", ItemCountSchema);

const CrateCountSchema = new Schema<CounterDoc>(
  {
    supply: { type: String, required: true },
    count: { type: Number, default: 0 },
  },
  { collection: "crate-count", timestamps: false },
);
CrateCountSchema.index({ supply: 1 }, { unique: true });

export const CrateCountModel: Model<CounterDoc> =
  (mongoose.models.CrateCount as Model<CounterDoc>) ||
  mongoose.model<CounterDoc>("CrateCount", CrateCountSchema);

// ---------- crates ----------
export interface CrateDoc {
  item_number: number;
  name: string;
  rarity: CrateRarity;
  owner: string | null;
  image: string | null;
  equipped: boolean;
  burnt: boolean;
  source: "purchase" | "hunt-drop" | "forge";
  /** Reserved for Bubblegum cNFT address once on-chain mint lands. */
  chainMint: string | null;
  market: typeof MARKET_SCHEMA;
  createdAt: Date;
  updatedAt: Date;
}

const CrateSchema = new Schema<CrateDoc>(
  {
    item_number: { type: Number, required: true },
    name: { type: String, required: true },
    rarity: { type: String, required: true },
    owner: { type: String, default: null },
    image: { type: String, default: null },
    equipped: { type: Boolean, default: false },
    burnt: { type: Boolean, default: false },
    source: { type: String, default: "purchase" },
    chainMint: { type: String, default: null },
    market: { type: MARKET_SCHEMA, default: () => ({}) },
  },
  { collection: "crates", timestamps: true },
);
CrateSchema.index({ item_number: 1 }, { unique: true });
CrateSchema.index({ owner: 1, rarity: 1, burnt: 1, "market.listed": 1 });

export const CrateModel: Model<CrateDoc> =
  (mongoose.models.Crate as Model<CrateDoc>) ||
  mongoose.model<CrateDoc>("Crate", CrateSchema);

// ---------- audit logs ----------
export interface NftMintDoc {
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
  createdAt: Date;
}
const NftMintSchema = new Schema<NftMintDoc>(
  {
    requestId: { type: String, required: true },
    item_number: { type: Number, required: true },
    id: { type: Number, required: true },
    type: { type: String, required: true },
    rarity: { type: String, required: true },
    owner: { type: String, required: true },
    attributes: { type: ATTR_SCHEMA, default: () => ({}) },
    edition: { type: String, default: "Genesis" },
    seed: { type: String, required: true },
    roll: { type: Number, required: true },
  },
  { collection: "nft-mints", timestamps: { createdAt: true, updatedAt: false } },
);
NftMintSchema.index({ requestId: 1 }, { unique: true });
NftMintSchema.index({ owner: 1, createdAt: -1 });

export const NftMintModel: Model<NftMintDoc> =
  (mongoose.models.NftMint as Model<NftMintDoc>) ||
  mongoose.model<NftMintDoc>("NftMint", NftMintSchema);

export interface NftDropDoc {
  requestId: string;
  item_number: number;
  name: string;
  rarity: CrateRarity;
  owner: string;
  source: "purchase" | "hunt-drop" | "forge";
  createdAt: Date;
}
const NftDropSchema = new Schema<NftDropDoc>(
  {
    requestId: { type: String, required: true },
    item_number: { type: Number, required: true },
    name: { type: String, required: true },
    rarity: { type: String, required: true },
    owner: { type: String, required: true },
    source: { type: String, default: "purchase" },
  },
  { collection: "nft-drops", timestamps: { createdAt: true, updatedAt: false } },
);
NftDropSchema.index({ requestId: 1 }, { unique: true });
NftDropSchema.index({ owner: 1, createdAt: -1 });

export const NftDropModel: Model<NftDropDoc> =
  (mongoose.models.NftDrop as Model<NftDropDoc>) ||
  mongoose.model<NftDropDoc>("NftDrop", NftDropSchema);

export interface SalvageLogDoc {
  requestId: string;
  wallet: string;
  item_number: number;
  rarity: ItemRarity;
  type: ItemType;
  value: number;
  createdAt: Date;
}
const SalvageLogSchema = new Schema<SalvageLogDoc>(
  {
    requestId: { type: String, required: true },
    wallet: { type: String, required: true },
    item_number: { type: Number, required: true },
    rarity: { type: String, required: true },
    type: { type: String, required: true },
    value: { type: Number, required: true },
  },
  { collection: "salvage-log", timestamps: { createdAt: true, updatedAt: false } },
);
SalvageLogSchema.index({ requestId: 1 }, { unique: true });
SalvageLogSchema.index({ wallet: 1, createdAt: -1 });

export const SalvageLogModel: Model<SalvageLogDoc> =
  (mongoose.models.SalvageLog as Model<SalvageLogDoc>) ||
  mongoose.model<SalvageLogDoc>("SalvageLog", SalvageLogSchema);

// ---------- price-feed ----------
export interface PriceFeedDoc {
  key: string;
  price: number;
  scrap_usd: number;
  updatedAt: Date;
}
const PriceFeedSchema = new Schema<PriceFeedDoc>(
  {
    key: { type: String, required: true },
    price: { type: Number, default: 1 },
    scrap_usd: { type: Number, default: 0.0001 },
  },
  { collection: "price-feed", timestamps: true },
);
PriceFeedSchema.index({ key: 1 }, { unique: true });

export const PriceFeedModel: Model<PriceFeedDoc> =
  (mongoose.models.PriceFeed as Model<PriceFeedDoc>) ||
  mongoose.model<PriceFeedDoc>("PriceFeed", PriceFeedSchema);
