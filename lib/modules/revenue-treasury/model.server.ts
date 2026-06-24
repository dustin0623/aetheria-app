import mongoose, { Schema, type Model } from "mongoose";
import type { CategoryKey } from "../leaderboard-cycles/logic";

export type RevenueSource = "chest" | "marketplace" | "registration";

export interface RevenueTreasuryDoc {
  key: RevenueSource;
  balance: number;
  lifetime: number;
}

const RevenueTreasurySchema = new Schema<RevenueTreasuryDoc>(
  {
    key: { type: String, required: true },
    balance: { type: Number, default: 0 },
    lifetime: { type: Number, default: 0 },
  },
  { collection: "revenue-treasury", timestamps: true },
);
RevenueTreasurySchema.index({ key: 1 }, { unique: true });

export const RevenueTreasuryModel: Model<RevenueTreasuryDoc> =
  (mongoose.models.RevenueTreasury as Model<RevenueTreasuryDoc>) ||
  mongoose.model<RevenueTreasuryDoc>(
    "RevenueTreasury",
    RevenueTreasurySchema,
  );

// Re-export for convenience (avoids callers importing from two places)
export type { CategoryKey };
