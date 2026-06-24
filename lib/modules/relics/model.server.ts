import mongoose, { Schema, type Model } from "mongoose";

export interface RelicMarket {
  listed: boolean;
  amount: number;
  price: number;
  seller: string | null;
  created: number;
  sold: number;
}

export interface RelicDoc {
  wallet: string;
  username: string;
  type: string; // e.g. "rare_relics"
  amount: number;
  market: RelicMarket;
  version: number;
}

const RelicMarketSubdoc = {
  listed: { type: Boolean, default: false },
  amount: { type: Number, default: 0 },
  price: { type: Number, default: 0 },
  seller: { type: String, default: null },
  created: { type: Number, default: 0 },
  sold: { type: Number, default: 0 },
};

const RelicSchema = new Schema<RelicDoc>(
  {
    wallet: { type: String, required: true },
    username: { type: String, required: true },
    type: { type: String, required: true },
    amount: { type: Number, default: 0 },
    market: { type: RelicMarketSubdoc, default: () => ({}) },
    version: { type: Number, default: 1 },
  },
  { collection: "relics", timestamps: true },
);
RelicSchema.index({ wallet: 1, type: 1 }, { unique: true });
RelicSchema.index({ "market.listed": 1, type: 1 });

export const RelicModel: Model<RelicDoc> =
  (mongoose.models.Relic as Model<RelicDoc>) ||
  mongoose.model<RelicDoc>("Relic", RelicSchema);
