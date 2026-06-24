import mongoose, { Schema, type Model } from "mongoose";
import type { QuestType, Rarity } from "../quests/loot";
import type { ItemSlot, QuestTypeMap } from "../quests/logic";

export interface ActiveQuestDoc {
  _id: mongoose.Types.ObjectId;
  wallet: string;
  username: string;
  template_id: mongoose.Types.ObjectId;
  board_date: string;
  quest_type: QuestType;
  tier: number;
  name: string;
  image_url: string;
  primary_stat: QuestTypeMap["primary"];
  secondary_stat: QuestTypeMap["secondary"];
  required_item_type: ItemSlot;
  equipped_item_rarity: Rarity | null;
  equipped_item_level: number;
  item_attribute_value: number;
  effective_primary_stat: number;
  secondary_stat_value: number | null;
  base_rolls: number;
  pearl_paid: number;
  multiplier_applied: number;
  started_at: number;
  completes_at: number;
  expires_at: number;
  collected: boolean;
  collected_at?: number;
  request_id: string;
}

const ActiveQuestSchema = new Schema<ActiveQuestDoc>(
  {
    wallet: { type: String, required: true },
    username: { type: String, required: true },
    template_id: { type: Schema.Types.ObjectId, required: true },
    board_date: { type: String, required: true },
    quest_type: { type: String, required: true },
    tier: { type: Number, required: true },
    name: { type: String, required: true },
    image_url: { type: String, default: "" },
    primary_stat: { type: String, required: true },
    secondary_stat: { type: String, default: null },
    required_item_type: { type: String, required: true },
    equipped_item_rarity: { type: String, default: null },
    equipped_item_level: { type: Number, default: 1 },
    item_attribute_value: { type: Number, default: 0 },
    effective_primary_stat: { type: Number, default: 0 },
    secondary_stat_value: { type: Number, default: null },
    base_rolls: { type: Number, default: 2 },
    pearl_paid: { type: Number, default: 0 },
    multiplier_applied: { type: Number, default: 1 },
    started_at: { type: Number, required: true },
    completes_at: { type: Number, required: true },
    expires_at: { type: Number, required: true },
    collected: { type: Boolean, default: false },
    collected_at: { type: Number },
    request_id: { type: String, required: true },
  },
  { collection: "active-quests", timestamps: true },
);
ActiveQuestSchema.index(
  { wallet: 1, board_date: 1, quest_type: 1, tier: 1 },
  { unique: true },
);
ActiveQuestSchema.index({ wallet: 1, collected: 1 });
ActiveQuestSchema.index({ expires_at: 1 });

export const ActiveQuestModel: Model<ActiveQuestDoc> =
  (mongoose.models.ActiveQuest as Model<ActiveQuestDoc>) ||
  mongoose.model<ActiveQuestDoc>("ActiveQuest", ActiveQuestSchema);
