/**
 * `battle_logs` — append-only audit of every raid resolution.
 * Stores the deterministic seed alongside the outcome so any battle can
 * be replayed and verified.
 */
import mongoose, { Schema, type Model } from "mongoose";

export interface BattleLogDoc {
  requestId: string;
  attackerWallet: string;
  targetWallet: string;
  seed: string;
  serverTimestamp: number;
  nonce: number;
  dodged: boolean;
  stealPercent: number;
  stolen: number;
  attackerScrapBefore: number;
  attackerScrapAfter: number;
  targetScrapBefore: number;
  targetScrapAfter: number;
  focusUsed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BattleLogSchema = new Schema<BattleLogDoc>(
  {
    requestId: { type: String, required: true },
    attackerWallet: { type: String, required: true },
    targetWallet: { type: String, required: true },
    seed: { type: String, required: true },
    serverTimestamp: { type: Number, required: true },
    nonce: { type: Number, required: true },
    dodged: { type: Boolean, required: true },
    stealPercent: { type: Number, required: true },
    stolen: { type: Number, required: true },
    attackerScrapBefore: { type: Number, required: true },
    attackerScrapAfter: { type: Number, required: true },
    targetScrapBefore: { type: Number, required: true },
    targetScrapAfter: { type: Number, required: true },
    focusUsed: { type: Boolean, default: false },
  },
  { collection: "battle_logs", timestamps: true },
);

// One log per requestId — second dispatch with the same id replays
// the cached result via the event-log dedup, never inserts twice.
BattleLogSchema.index({ requestId: 1 }, { unique: true });
BattleLogSchema.index({ attackerWallet: 1, createdAt: -1 });
BattleLogSchema.index({ targetWallet: 1, createdAt: -1 });

export const BattleLogModel: Model<BattleLogDoc> =
  (mongoose.models.BattleLog as Model<BattleLogDoc>) ||
  mongoose.model<BattleLogDoc>("BattleLog", BattleLogSchema);
