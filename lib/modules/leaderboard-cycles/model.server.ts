import mongoose, { Schema, type Model } from "mongoose";
import type { CategoryKey } from "../leaderboard/logic";

export interface CyclePayoutEntry {
  category: CategoryKey;
  rank: number;
  wallet: string;
  score: number;
  amount: number;
  /** On-chain signature, or null if treasury not configured / payout failed. */
  signature: string | null;
  error?: string | null;
}

export interface LeaderboardCycleDoc {
  cycleId: string;
  startedAt: number;
  completedAt: number | null;
  cycleStart: number;
  cycleEnd: number;
  totalRevenue: number;
  revenueBySource: Record<string, number>;
  poolByCategory: Record<string, number>;
  payouts: CyclePayoutEntry[];
  residueByCategory: Record<string, number>;
  status: "ok" | "skipped" | "partial" | "error";
  note?: string;
}

const LeaderboardCycleSchema = new Schema<LeaderboardCycleDoc>(
  {
    cycleId: { type: String, required: true },
    startedAt: { type: Number, required: true },
    completedAt: { type: Number, default: null },
    cycleStart: { type: Number, required: true },
    cycleEnd: { type: Number, required: true },
    totalRevenue: { type: Number, default: 0 },
    revenueBySource: { type: Schema.Types.Mixed, default: {} },
    poolByCategory: { type: Schema.Types.Mixed, default: {} },
    payouts: { type: [{ type: Schema.Types.Mixed }], default: [] },
    residueByCategory: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, default: "ok" },
    note: { type: String, default: "" },
  },
  { collection: "leaderboard-cycles", timestamps: true },
);
LeaderboardCycleSchema.index({ cycleId: 1 }, { unique: true });
LeaderboardCycleSchema.index({ cycleEnd: -1 });

export const LeaderboardCycleModel: Model<LeaderboardCycleDoc> =
  (mongoose.models.LeaderboardCycle as Model<LeaderboardCycleDoc>) ||
  mongoose.model<LeaderboardCycleDoc>(
    "LeaderboardCycle",
    LeaderboardCycleSchema,
  );
