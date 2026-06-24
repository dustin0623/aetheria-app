import mongoose, { Schema, type Model } from "mongoose";
import type { QuestType } from "../quest-log/loot";
import type { RelicMap } from "../active-quests/logic";

export interface QuestLogDoc {
  wallet: string;
  username: string;
  action: "start" | "collect";
  request_id: string;
  quest_type: QuestType;
  tier: number;
  name: string;
  board_date: string;
  started_at?: number;
  base_roll?: number;
  effective_roll?: number;
  draw_count?: number;
  rewards?: RelicMap;
  xp?: number;
  seed?: string;
  pearl_paid?: number;
  time: Date;
}

const QuestLogSchema = new Schema<QuestLogDoc>(
  {
    wallet: { type: String, required: true },
    username: { type: String, required: true },
    action: { type: String, required: true },
    request_id: { type: String, required: true },
    quest_type: { type: String, required: true },
    tier: { type: Number, required: true },
    name: { type: String, required: true },
    board_date: { type: String, required: true },
    started_at: { type: Number },
    base_roll: { type: Number },
    effective_roll: { type: Number },
    draw_count: { type: Number },
    rewards: { type: Schema.Types.Mixed },
    xp: { type: Number },
    seed: { type: String },
    pearl_paid: { type: Number },
    time: { type: Date, default: () => new Date() },
  },
  { collection: "quest-log", timestamps: false },
);
QuestLogSchema.index({ wallet: 1, time: -1 });
QuestLogSchema.index({ request_id: 1, action: 1 }, { unique: true });

export const QuestLogModel: Model<QuestLogDoc> =
  (mongoose.models.QuestLog as Model<QuestLogDoc>) ||
  mongoose.model<QuestLogDoc>("QuestLog", QuestLogSchema);
