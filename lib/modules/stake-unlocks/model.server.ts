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
