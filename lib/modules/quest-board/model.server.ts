import mongoose, { Schema, type Model } from "mongoose";
import type { QuestType } from "../quest-log/loot";

export interface BoardSlot {
  quest_type: QuestType;
  tier: number;
  template_id: mongoose.Types.ObjectId;
}

export interface QuestBoardDoc {
  date: string; // yyyy-mm-dd UTC
  slots: BoardSlot[];
  seed: string;
}

const QuestBoardSchema = new Schema<QuestBoardDoc>(
  {
    date: { type: String, required: true, unique: true },
    slots: { type: Schema.Types.Mixed, default: [] },
    seed: { type: String, default: "" },
  },
  { collection: "quest-board", timestamps: true },
);

export const QuestBoardModel: Model<QuestBoardDoc> =
  (mongoose.models.QuestBoard as Model<QuestBoardDoc>) ||
  mongoose.model<QuestBoardDoc>("QuestBoard", QuestBoardSchema);
