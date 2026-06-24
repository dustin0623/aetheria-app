import mongoose, { Schema, type Model } from "mongoose";
import type { PlayerDoc } from "./types";

const PlayerSchema = new Schema<PlayerDoc>(
  {
    wallet: { type: String, required: true },
    username: { type: String, required: true },
    usernameLower: { type: String, required: true },
    accessRevoked: { type: Boolean, default: false },
    biolumen: { type: Number, default: 0 },
    favor: { type: Number, default: 0 },
    scrap: { type: Number, default: 1 },
    health: { type: Number, default: 10 },
    damage: { type: Number, default: 10 },
    defense: { type: Number, default: 10 },
    engineering: { type: Number, default: 1 },
    cooldown: { type: Number, default: () => Date.now() },
    minerate: { type: Number, default: 0.0001 },
    attacks: { type: Number, default: 3 },
    lastregen: { type: Number, default: () => Date.now() },
    claims: { type: Number, default: 3 },
    lastclaim: { type: Number, default: () => Date.now() },
    registrationTime: { type: Number, default: () => Date.now() },
    lastBattle: { type: Number, default: 0 },
    last_upgrade_time: { type: Number, default: () => Date.now() },
    stats: {
      damage: { type: Number, default: 10 },
      defense: { type: Number, default: 10 },
      engineering: { type: Number, default: 1 },
      dodge: { type: Number, default: 0 },
      crit: { type: Number, default: 0 },
      luck: { type: Number, default: 0 },
    },
    consumables: {
      protection: { type: Number, default: 0 },
      protection_times: { type: [Number], default: [] },
      focus: { type: Number, default: 0 },
    },
    hiveEngineStake: { type: Number, default: 0 },
    items: { type: Schema.Types.Mixed, default: {} },
    boss_data: { type: [{ type: Schema.Types.Mixed }], default: [] },
    level: { type: Number, default: 1 },
    experience: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
  },
  { collection: "players", timestamps: true },
);

PlayerSchema.index({ wallet: 1 }, { unique: true });
PlayerSchema.index({ usernameLower: 1 }, { unique: true });

export const PlayerModel: Model<PlayerDoc> =
  (mongoose.models.Player as Model<PlayerDoc>) ||
  mongoose.model<PlayerDoc>("Player", PlayerSchema);
