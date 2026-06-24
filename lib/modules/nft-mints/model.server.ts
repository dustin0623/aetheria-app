import mongoose, { Schema, type Model } from "mongoose";
import type { AttributeSet, ItemRarity, ItemType } from "../nft/crate-loot";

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
}

const NftMintSchema = new Schema<NftMintDoc>(
  {
    requestId: { type: String, required: true },
    item_number: { type: Number, required: true },
    id: { type: Number, required: true },
    type: { type: String, required: true },
    rarity: { type: String, required: true },
    owner: { type: String, required: true },
    attributes: { type: Schema.Types.Mixed, required: true },
    edition: { type: String, default: "Genesis" },
    seed: { type: String, required: true },
    roll: { type: Number, required: true },
  },
  { collection: "nft-mints", timestamps: true },
);
NftMintSchema.index({ requestId: 1 }, { unique: true });
NftMintSchema.index({ owner: 1 });

export const NftMintModel: Model<NftMintDoc> =
  (mongoose.models.NftMint as Model<NftMintDoc>) ||
  mongoose.model<NftMintDoc>("NftMint", NftMintSchema);
