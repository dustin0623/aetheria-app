import mongoose, { Schema, type Model } from "mongoose";
import type { AttributeSet, ItemType } from "../nft/crate-loot";

export interface ItemTemplateDoc {
  id: number;
  name: string;
  type: ItemType;
  edition: string;
  max_supply: number;
  description: string;
  image: string | null;
  attributes: AttributeSet;
}

const ATTR_SCHEMA = {
  damage: { type: Number, default: 0 },
  defense: { type: Number, default: 0 },
  engineering: { type: Number, default: 0 },
  dodge: { type: Number, default: 0 },
  crit: { type: Number, default: 0 },
  luck: { type: Number, default: 0 },
};

const ItemTemplateSchema = new Schema<ItemTemplateDoc>(
  {
    id: { type: Number, required: true },
    name: { type: String, required: true },
    type: { type: String, required: true },
    edition: { type: String, default: "Genesis" },
    max_supply: { type: Number, default: 10000 },
    description: { type: String, default: "" },
    image: { type: String, default: null },
    attributes: { type: ATTR_SCHEMA, default: () => ({}) },
  },
  { collection: "item-templates", timestamps: true },
);
ItemTemplateSchema.index({ id: 1 }, { unique: true });
ItemTemplateSchema.index({ type: 1 });

export const ItemTemplateModel: Model<ItemTemplateDoc> =
  (mongoose.models.ItemTemplate as Model<ItemTemplateDoc>) ||
  mongoose.model<ItemTemplateDoc>("ItemTemplate", ItemTemplateSchema);
