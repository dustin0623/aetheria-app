/**
 * Phase 12 — Leaderboard reward cycle.
 *
 *   1. Drain `revenue-treasury` for each source (chest, marketplace,
 *      registration) and also sweep the existing `marketplace-treasury`
 *      singleton (Phase 11 writes there directly).
 *   2. Split the total revenue across the four categories.
 *   3. Score the top-N for each category.
 *   4. For each winner, send PEARL from `LEADERBOARD_TREASURY` via the
 *      treasury helper. If the leaderboard treasury is not configured we
 *      log the cycle in `leaderboard-cycles` with status='skipped' and
 *      refund the revenue back into the accumulator so nothing is lost.
 *   5. Persist a `leaderboard-cycles` row with full payout breakdown.
 */
import { randomUUID } from "crypto";

import { connectDatabase } from "../../config/database";
import { config } from "../../config/config";
import { MarketplaceTreasuryModel } from "../marketplace/models.server";
import { sendPearlFromLeaderboardTreasury } from "../treasury/repository.server";
import {
  CATEGORIES,
  distributePool,
  splitRevenue,
  MIN_CYCLE_REVENUE,
  type CategoryKey,
  type RankedWallet,
} from "./logic";
import {
  LeaderboardCycleModel,
  creditRevenue,
  drainRevenueSource,
  type CyclePayoutEntry,
} from "./models.server";
import {
  topByCombat,
  topByEngineering,
  topByRaidWins,
  topByStake,
} from "./scoring.server";

const CYCLE_WINDOW_MS = 15 * 60 * 1000;

export interface CycleResult {
  cycleId: string;
  status: "ok" | "skipped" | "partial" | "error";
  totalRevenue: number;
  payoutCount: number;
  note?: string;
}

/** Drain `marketplace-treasury.balance` and reset it atomically. */
async function drainMarketplaceTreasury(): Promise<number> {
  const prior = await MarketplaceTreasuryModel.findOneAndUpdate(
    { key: "fees" },
    { $set: { balance: 0 } },
    { upsert: true, returnDocument: "before" },
  ).lean<{ balance: number } | null>();
  return prior?.balance ?? 0;
}

/** Refund a drained-but-undistributed amount back to a revenue source. */
async function refundRevenue(
  revenueBySource: Record<string, number>,
): Promise<void> {
  for (const [src, amt] of Object.entries(revenueBySource)) {
    if (amt > 0 && (src === "chest" || src === "registration")) {
      await creditRevenue(src as "chest" | "registration", amt);
    }
  }
  // Marketplace residue goes back to marketplace-treasury.
  const mkt = revenueBySource.marketplace ?? 0;
  if (mkt > 0) {
    await MarketplaceTreasuryModel.updateOne(
      { key: "fees" },
      { $setOnInsert: { key: "fees" }, $inc: { balance: mkt } },
      { upsert: true },
    );
  }
}

async function scoreCategory(
  category: CategoryKey,
  cycleStart: number,
  cycleEnd: number,
): Promise<RankedWallet[]> {
  switch (category) {
    case "husbandry":
      return topByEngineering();
    case "tide-strength":
      return topByCombat();
    case "vault":
      return topByStake();
    case "raids":
      return topByRaidWins(cycleStart, cycleEnd);
  }
}

export async function runLeaderboardCycle(
  now: number = Date.now(),
): Promise<CycleResult> {
  await connectDatabase();

  const cycleId = randomUUID();
  const startedAt = now;
  const cycleEnd = now;
  const cycleStart = now - CYCLE_WINDOW_MS;

  // 1. Drain revenue sources.
  const chest = await drainRevenueSource("chest");
  const registration = await drainRevenueSource("registration");
  const marketplaceLedger = await drainRevenueSource("marketplace");
  const marketplaceFees = await drainMarketplaceTreasury();
  const revenueBySource: Record<string, number> = {
    chest,
    registration,
    marketplace: marketplaceLedger + marketplaceFees,
  };
  const totalRevenue =
    revenueBySource.chest +
    revenueBySource.registration +
    revenueBySource.marketplace;

  // 2. Floor / leaderboard treasury guard.
  if (totalRevenue < MIN_CYCLE_REVENUE) {
    await LeaderboardCycleModel.create({
      cycleId,
      startedAt,
      completedAt: Date.now(),
      cycleStart,
      cycleEnd,
      totalRevenue,
      revenueBySource,
      poolByCategory: {},
      payouts: [],
      residueByCategory: {},
      status: "skipped",
      note: "below MIN_CYCLE_REVENUE",
    });
    return { cycleId, status: "skipped", totalRevenue, payoutCount: 0 };
  }
  if (!config.leaderboardTreasuryAddress || !config.leaderboardTreasuryPrivateKey) {
    await refundRevenue(revenueBySource);
    await LeaderboardCycleModel.create({
      cycleId,
      startedAt,
      completedAt: Date.now(),
      cycleStart,
      cycleEnd,
      totalRevenue,
      revenueBySource,
      poolByCategory: {},
      payouts: [],
      residueByCategory: {},
      status: "skipped",
      note: "LEADERBOARD_TREASURY not configured — revenue refunded",
    });
    return {
      cycleId,
      status: "skipped",
      totalRevenue,
      payoutCount: 0,
      note: "leaderboard treasury not configured",
    };
  }

  // 3. Split + score + distribute.
  const pools = splitRevenue(totalRevenue);
  const poolByCategory: Record<string, number> = {};
  const residueByCategory: Record<string, number> = {};
  const payouts: CyclePayoutEntry[] = [];

  for (const { category, pool } of pools) {
    poolByCategory[category] = pool;
    if (pool <= 0) {
      residueByCategory[category] = 0;
      continue;
    }
    const ranked = await scoreCategory(category, cycleStart, cycleEnd);
    const { payouts: catPayouts, residue } = distributePool(pool, ranked);
    residueByCategory[category] = residue;
    for (const p of catPayouts) {
      payouts.push({
        category,
        rank: p.rank,
        wallet: p.wallet,
        score: p.score,
        amount: p.amount,
        signature: null,
      });
    }
  }

  // 4. On-chain payout per winner. Failures recorded inline; don't abort the cycle.
  let partial = false;
  for (const entry of payouts) {
    if (entry.amount <= 0) continue;
    try {
      const sig = await sendPearlFromLeaderboardTreasury(
        entry.wallet,
        entry.amount,
      );
      entry.signature = sig;
    } catch (err) {
      partial = true;
      entry.error = err instanceof Error ? err.message : String(err);
      // Roll the failed payout back into the residue for that category so
      // the next cycle has a chance to deliver it.
      residueByCategory[entry.category] =
        (residueByCategory[entry.category] ?? 0) + entry.amount;
    }
  }

  // 5. Roll residues forward — marketplace bucket since it covers the
  // largest, most predictable revenue stream.
  const residueTotal = CATEGORIES.reduce(
    (s, c) => s + (residueByCategory[c] ?? 0),
    0,
  );
  if (residueTotal > 0) {
    await creditRevenue("marketplace", residueTotal);
  }

  const status: CycleResult["status"] = partial ? "partial" : "ok";
  await LeaderboardCycleModel.create({
    cycleId,
    startedAt,
    completedAt: Date.now(),
    cycleStart,
    cycleEnd,
    totalRevenue,
    revenueBySource,
    poolByCategory,
    payouts,
    residueByCategory,
    status,
  });

  return {
    cycleId,
    status,
    totalRevenue,
    payoutCount: payouts.filter((p) => p.signature).length,
  };
}
