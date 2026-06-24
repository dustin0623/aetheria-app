/**
 * Phase 9 — Quest Mongo collections.
 *
 *   quest-templates — hand-authored mission pool (seeded at bootstrap).
 *   quest-board     — singleton document holding today's 25-slot rotation.
 *   active-quests   — in-progress quests; one row per (user × type × tier × board).
 *   quest-log       — append-only audit log (start + collect events).
 *   relics          — per-player fractional relic balances.
 */
import mongoose, { Schema, type Model } from "mongoose";
import type { QuestType, Rarity } from "../quest-log/loot";
import type { ItemSlot, QuestTypeMap, RelicMap } from "../active-quests/logic";

// ---------- quest-templates ----------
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

// ---------- quest-board ----------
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

// ---------- active-quests ----------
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

// ---------- quest-log ----------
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

// ---------- relics ----------
export interface RelicMarket {
  listed: boolean;
  amount: number;
  price: number;
  seller: string | null;
  created: number;
  sold: number;
}
export interface RelicDoc {
  wallet: string;
  username: string;
  type: string; // e.g. "rare_relics"
  amount: number;
  market: RelicMarket;
  version: number;
}
const RelicMarketSubdoc = {
  listed: { type: Boolean, default: false },
  amount: { type: Number, default: 0 },
  price: { type: Number, default: 0 },
  seller: { type: String, default: null },
  created: { type: Number, default: 0 },
  sold: { type: Number, default: 0 },
};
const RelicSchema = new Schema<RelicDoc>(
  {
    wallet: { type: String, required: true },
    username: { type: String, required: true },
    type: { type: String, required: true },
    amount: { type: Number, default: 0 },
    market: { type: RelicMarketSubdoc, default: () => ({}) },
    version: { type: Number, default: 1 },
  },
  { collection: "relics", timestamps: true },
);
RelicSchema.index({ wallet: 1, type: 1 }, { unique: true });
RelicSchema.index({ "market.listed": 1, type: 1 });

export const RelicModel: Model<RelicDoc> =
  (mongoose.models.Relic as Model<RelicDoc>) ||
  mongoose.model<RelicDoc>("Relic", RelicSchema);
