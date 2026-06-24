import mongoose, { Schema, type Model } from "mongoose";
import type { CrateRarity } from "../nft/crate-loot";

export interface NftDropDoc {
  requestId: string;
  item_number: number;
  name: string;
  rarity: CrateRarity;
  owner: string;
  source: "purchase" | "hunt-drop" | "forge";
}

const NftDropSchema = new Schema<NftDropDoc>(
  {
    requestId: { type: String, required: true },
    item_number: { type: Number, required: true },
    name: { type: String, required: true },
    rarity: { type: String, required: true },
    owner: { type: String, required: true },
    source: { type: String, required: true },
  },
  { collection: "nft-drops", timestamps: true },
);
NftDropSchema.index({ requestId: 1 }, { unique: true });
NftDropSchema.index({ owner: 1 });

export const NftDropModel: Model<NftDropDoc> =
  (mongoose.models.NftDrop as Model<NftDropDoc>) ||
  mongoose.model<NftDropDoc>("NftDrop", NftDropSchema);
