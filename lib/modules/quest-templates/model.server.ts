import mongoose, { Schema, type Model } from "mongoose";
import type { QuestType } from "../quest-log/loot";

export interface QuestTemplateDoc {
  _id: mongoose.Types.ObjectId;
  name: string;
  quest_type: QuestType;
  tier: number;
  description: string;
  image_url: string;
  flavor: string;
}

const QuestTemplateSchema = new Schema<QuestTemplateDoc>(
  {
    name: { type: String, required: true, unique: true },
    quest_type: { type: String, required: true },
    tier: { type: Number, required: true },
    description: { type: String, default: "" },
    image_url: { type: String, default: "" },
    flavor: { type: String, default: "" },
  },
  { collection: "quest-templates", timestamps: true },
);
QuestTemplateSchema.index({ quest_type: 1, tier: 1 });

export const QuestTemplateModel: Model<QuestTemplateDoc> =
  (mongoose.models.QuestTemplate as Model<QuestTemplateDoc>) ||
  mongoose.model<QuestTemplateDoc>("QuestTemplate", QuestTemplateSchema);
