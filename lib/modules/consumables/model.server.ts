import mongoose, { Schema, type Model } from "mongoose";

export const MARKET_SUBDOC = {
  listed: { type: Boolean, default: false },
  amount: { type: Number, default: 0 },
  price: { type: Number, default: 0 },
  seller: { type: String, default: null },
  created: { type: Number, default: 0 },
  sold: { type: Number, default: 0 },
};

export interface ConsumableMarket {
  listed: boolean;
  amount: number;
  price: number;
  seller: string | null;
  created: number;
  sold: number;
}

export interface ConsumableDoc {
  wallet: string;
  username: string;
  type: string; // e.g. "ward_consumable"
  amount: number;
  market: ConsumableMarket;
  version: number;
}

const ConsumableSchema = new Schema<ConsumableDoc>(
  {
    wallet: { type: String, required: true },
    username: { type: String, required: true },
    type: { type: String, required: true },
    amount: { type: Number, default: 0 },
    market: { type: MARKET_SUBDOC, default: () => ({}) },
    version: { type: Number, default: 1 },
  },
  { collection: "consumables", timestamps: true },
);
ConsumableSchema.index({ wallet: 1, type: 1 }, { unique: true });
ConsumableSchema.index({ "market.listed": 1, type: 1 });

export const ConsumableModel: Model<ConsumableDoc> =
  (mongoose.models.Consumable as Model<ConsumableDoc>) ||
  mongoose.model<ConsumableDoc>("Consumable", ConsumableSchema);
