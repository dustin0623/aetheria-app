import mongoose, { Schema, type Model } from "mongoose";

export interface DepositDoc {
  signature: string; // unique — dedup key
  wallet: string;
  token: "PEARL" | "SOL";
  amount: number;
  creditedAt: number;
}

const DepositSchema = new Schema<DepositDoc>(
  {
    signature: { type: String, required: true },
    wallet: { type: String, required: true, index: true },
    token: { type: String, enum: ["PEARL", "SOL"], required: true },
    amount: { type: Number, required: true },
    creditedAt: { type: Number, default: () => Date.now() },
  },
  { collection: "deposits" },
);

DepositSchema.index({ signature: 1 }, { unique: true });

export const DepositModel: Model<DepositDoc> =
  (mongoose.models.Deposit as Model<DepositDoc>) ||
  mongoose.model<DepositDoc>("Deposit", DepositSchema);
