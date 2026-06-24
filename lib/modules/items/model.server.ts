import mongoose, { Schema, type Model } from "mongoose";
import type { AttributeSet, ItemRarity, ItemType } from "../nft/crate-loot";

export type { ItemRarity, ItemType };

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
