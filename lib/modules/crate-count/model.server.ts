import mongoose, { Schema, type Model } from "mongoose";

export interface CrateCountDoc {
  supply: string;
  count: number;
}

const CrateCountSchema = new Schema<CrateCountDoc>(
  {
    supply: { type: String, required: true },
    count: { type: Number, default: 0 },
  },
  { collection: "crate-count", timestamps: false },
);
CrateCountSchema.index({ supply: 1 }, { unique: true });

export const CrateCountModel: Model<CrateCountDoc> =
  (mongoose.models.CrateCount as Model<CrateCountDoc>) ||
  mongoose.model<CrateCountDoc>("CrateCount", CrateCountSchema);
