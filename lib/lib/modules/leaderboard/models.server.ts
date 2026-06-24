/**
 * Phase 12 — Leaderboard rewards Mongo collections.
 *
 *   revenue-treasury    — per-source singleton accumulator (key='chest' | 'marketplace' | …).
 *                         Handlers credit here; the lb-rewards worker drains it on its 15-min tick.
 *   leaderboard-cycles  — append-only audit of every cycle (revenue, splits, payouts, tx sigs).
 */
import mongoose, { Schema, type Model } from "mongoose";

import type { CategoryKey } from "./logic";

// ---------- revenue-treasury ----------
export type RevenueSource = "chest" | "marketplace" | "registration";

export interface RevenueTreasuryDoc {
  key: RevenueSource;
  balance: number;
  lifetime: number;
}

const RevenueTreasurySchema = new Schema<RevenueTreasuryDoc>(
  {
    key: { type: String, required: true },
    balance: { type: Number, default: 0 },
    lifetime: { type: Number, default: 0 },
  },
  { collection: "revenue-treasury", timestamps: true },
);
RevenueTreasurySchema.index({ key: 1 }, { unique: true });

export const RevenueTreasuryModel: Model<RevenueTreasuryDoc> =
  (mongoose.models.RevenueTreasury as Model<RevenueTreasuryDoc>) ||
  mongoose.model<RevenueTreasuryDoc>(
    "RevenueTreasury",
    RevenueTreasurySchema,
  );

// ---------- leaderboard-cycles ----------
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

/**
 * Atomically drain a revenue source's balance, returning the prior value.
 * Uses `returnDocument: 'before'` so concurrent debits credited mid-drain
 * stay in the post-drain balance for the next cycle.
 */
export async function drainRevenueSource(
  key: RevenueSource,
): Promise<number> {
  const prior = await RevenueTreasuryModel.findOneAndUpdate(
    { key },
    { $set: { balance: 0 } },
    { upsert: true, returnDocument: "before" },
  ).lean<{ balance: number } | null>();
  return prior?.balance ?? 0;
}

/** Credit a revenue source. Called by handlers (chest buys, marketplace fees, …). */
export async function creditRevenue(
  key: RevenueSource,
  amount: number,
): Promise<void> {
  if (!Number.isFinite(amount) || amount <= 0) return;
  await RevenueTreasuryModel.updateOne(
    { key },
    {
      $setOnInsert: { key },
      $inc: { balance: amount, lifetime: amount },
    },
    { upsert: true },
  );
}
