import mongoose, { Schema, type Model } from "mongoose";

export interface PriceFeedDoc {
  key: string; // singleton "live"
  price: number;
  scrap_usd: number;
}

const PriceFeedSchema = new Schema<PriceFeedDoc>(
  {
    key: { type: String, required: true },
    price: { type: Number, default: 1000 },
    scrap_usd: { type: Number, default: 0.0001 },
  },
  { collection: "price-feed", timestamps: true },
);
PriceFeedSchema.index({ key: 1 }, { unique: true });

export const PriceFeedModel: Model<PriceFeedDoc> =
  (mongoose.models.PriceFeed as Model<PriceFeedDoc>) ||
  mongoose.model<PriceFeedDoc>("PriceFeed", PriceFeedSchema);
