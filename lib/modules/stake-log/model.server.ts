import mongoose, { Schema, type Model } from "mongoose";

export type StakeAction = "stake" | "unstake" | "claim";

export interface StakeLogDoc {
  requestId: string;
  wallet: string;
  action: StakeAction;
  amount: number;
  newStake: number;
  newScrap: number;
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
