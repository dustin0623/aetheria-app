/**
 * Phase 10 — Staking Mongo collections.
 *
 *   stake-unlocks — one row per `unstake` event; matures after the 7-day
 *                   cooldown and is consumed by `claim-rewards`. Storing
 *                   each unlock as its own row (instead of an array on the
 *                   player) lets concurrent unstakes proceed without
 *                   document-level write contention and gives us a natural
 *                   audit trail.
 *   stake-log     — append-only audit of every stake / unstake / claim.
 */
import mongoose, { Schema, type Model } from "mongoose";

export interface StakeUnlockDoc {
  wallet: string;
  amount: number;
  createdAt: number;
  availableAt: number;
  claimed: boolean;
  claimedAt: number | null;
  /** Source `unstake` requestId — gives us idempotency on the unstake side. */
  requestId: string;
}

const StakeUnlockSchema = new Schema<StakeUnlockDoc>(
  {
    wallet: { type: String, required: true },
    amount: { type: Number, required: true },
    createdAt: { type: Number, required: true },
    availableAt: { type: Number, required: true },
    claimed: { type: Boolean, default: false },
    claimedAt: { type: Number, default: null },
    requestId: { type: String, required: true },
  },
  { collection: "stake-unlocks", timestamps: false },
);
StakeUnlockSchema.index({ requestId: 1 }, { unique: true });
StakeUnlockSchema.index({ wallet: 1, claimed: 1, availableAt: 1 });

export const StakeUnlockModel: Model<StakeUnlockDoc> =
  (mongoose.models.StakeUnlock as Model<StakeUnlockDoc>) ||
  mongoose.model<StakeUnlockDoc>("StakeUnlock", StakeUnlockSchema);

export type StakeAction = "stake" | "unstake" | "claim";

export interface StakeLogDoc {
  requestId: string;
  wallet: string;
  action: StakeAction;
  amount: number;
  newStake: number;
  newScrap: number;
  /** For `unstake`: when the unlock matures. */
  availableAt?: number | null;
  time: Date;
}

const StakeLogSchema = new Schema<StakeLogDoc>(
  {
    requestId: { type: String, required: true },
    wallet: { type: String, required: true },
    action: { type: String, required: true },
    amount: { type: Number, required: true },
    newStake: { type: Number, required: true },
    newScrap: { type: Number, required: true },
    availableAt: { type: Number, default: null },
    time: { type: Date, default: () => new Date() },
  },
  { collection: "stake-log", timestamps: false },
);
StakeLogSchema.index({ requestId: 1, action: 1 }, { unique: true });
StakeLogSchema.index({ wallet: 1, time: -1 });

export const StakeLogModel: Model<StakeLogDoc> =
  (mongoose.models.StakeLog as Model<StakeLogDoc>) ||
  mongoose.model<StakeLogDoc>("StakeLog", StakeLogSchema);
