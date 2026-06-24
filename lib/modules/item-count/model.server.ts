import mongoose, { Schema, type Model } from "mongoose";

export interface ItemCountDoc {
  supply: string;
  count: number;
}

const ItemCountSchema = new Schema<ItemCountDoc>(
  {
    supply: { type: String, required: true },
    count: { type: Number, default: 0 },
  },
  { collection: "item-count", timestamps: false },
);
ItemCountSchema.index({ supply: 1 }, { unique: true });

export const ItemCountModel: Model<ItemCountDoc> =
  (mongoose.models.ItemCount as Model<ItemCountDoc>) ||
  mongoose.model<ItemCountDoc>("ItemCount", ItemCountSchema);
