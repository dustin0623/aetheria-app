import mongoose, { Schema, type Model } from "mongoose";

export interface MarketplaceTreasuryDoc {
  key: string; // singleton 'fees'
  balance: number;
  lifetimeFees: number;
  lifetimeVolume: number;
}

const MarketplaceTreasurySchema = new Schema<MarketplaceTreasuryDoc>(
  {
    key: { type: String, required: true },
    balance: { type: Number, default: 0 },
    lifetimeFees: { type: Number, default: 0 },
    lifetimeVolume: { type: Number, default: 0 },
  },
  { collection: "marketplace-treasury", timestamps: true },
);
MarketplaceTreasurySchema.index({ key: 1 }, { unique: true });

export const MarketplaceTreasuryModel: Model<MarketplaceTreasuryDoc> =
  (mongoose.models.MarketplaceTreasury as Model<MarketplaceTreasuryDoc>) ||
  mongoose.model<MarketplaceTreasuryDoc>(
    "MarketplaceTreasury",
    MarketplaceTreasurySchema,
  );
