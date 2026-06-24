import mongoose, { Schema, type Model } from "mongoose";
import type { CrateRarity } from "../nft/crate-loot";

export type { CrateRarity };

const MARKET_SCHEMA = {
  listed: { type: Boolean, default: false },
  price: { type: Number, default: 0 },
  seller: { type: String, default: null },
  created: { type: Number, default: 0 },
  expires: { type: Number, default: 0 },
  sold: { type: Number, default: 0 },
};

export interface CrateDoc {
  item_number: number;
  name: string;
  rarity: CrateRarity;
  owner: string | null;
  image: string | null;
  equipped: boolean;
  burnt: boolean;
  source: "purchase" | "hunt-drop" | "forge";
  /** Reserved for Bubblegum mint address once on-chain mint lands. */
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
    source: { type: String, required: true },
    chainMint: { type: String, default: null },
    market: { type: MARKET_SCHEMA, default: () => ({}) },
  },
  { collection: "crates", timestamps: true },
);
CrateSchema.index({ item_number: 1 }, { unique: true });
CrateSchema.index({ owner: 1 });

export const CrateModel: Model<CrateDoc> =
  (mongoose.models.Crate as Model<CrateDoc>) ||
  mongoose.model<CrateDoc>("Crate", CrateSchema);
