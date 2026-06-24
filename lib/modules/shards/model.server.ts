/**
 * `shards` — per-player accumulated boss-hunt shards (ex-relics).
 * Upserted on every miss outcome by `(wallet, type)`.
 */
import mongoose, { Schema, type Model } from "mongoose";

export interface ShardDoc {
  wallet: string;
  /** `common_shards | uncommon_shards | rare_shards | epic_shards | legendary_shards` */
  type: string;
  amount: number;
  createdAt: Date;
  updatedAt: Date;
}

const ShardSchema = new Schema<ShardDoc>(
  {
    wallet: { type: String, required: true },
    type: { type: String, required: true },
    amount: { type: Number, default: 0 },
  },
  { collection: "shards", timestamps: true },
);

ShardSchema.index({ wallet: 1, type: 1 }, { unique: true });

export const ShardModel: Model<ShardDoc> =
  (mongoose.models.Shard as Model<ShardDoc>) ||
  mongoose.model<ShardDoc>("Shard", ShardSchema);
