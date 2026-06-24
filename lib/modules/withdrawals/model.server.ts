import mongoose, { Schema, type Model } from "mongoose";

export interface WithdrawalDoc {
  wallet: string;
  token: "PEARL" | "SOL";
  amount: number;
  destination: string;
  signature: string | null;
  status: "pending" | "sent" | "failed" | "refunded";
  nonce: string;
  error?: string;
  createdAt: number;
  sentAt?: number;
}

const WithdrawalSchema = new Schema<WithdrawalDoc>(
  {
    wallet: { type: String, required: true, index: true },
    token: { type: String, enum: ["PEARL", "SOL"], required: true },
    amount: { type: Number, required: true },
    destination: { type: String, required: true },
    signature: { type: String, default: null },
    status: {
      type: String,
      enum: ["pending", "sent", "failed", "refunded"],
      default: "pending",
    },
    nonce: { type: String, required: true },
    error: { type: String },
    createdAt: { type: Number, default: () => Date.now() },
    sentAt: { type: Number },
  },
  { collection: "withdrawals" },
);

// Idempotency: same (wallet, nonce) cannot create two withdrawals.
WithdrawalSchema.index({ wallet: 1, nonce: 1 }, { unique: true });

export const WithdrawalModel: Model<WithdrawalDoc> =
  (mongoose.models.Withdrawal as Model<WithdrawalDoc>) ||
  mongoose.model<WithdrawalDoc>("Withdrawal", WithdrawalSchema);
