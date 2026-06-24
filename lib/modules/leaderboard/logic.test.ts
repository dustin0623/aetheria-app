import { describe, expect, it } from "vitest";

import {
  CATEGORIES,
  CATEGORY_SPLIT_BPS,
  RANK_PAYOUT_BPS,
  TOP_N,
  combatScore,
  distributePool,
  splitRevenue,
} from "./logic";

describe("leaderboard.logic", () => {
  it("category splits sum to 10_000 bps", () => {
    const total = CATEGORIES.reduce((s, c) => s + CATEGORY_SPLIT_BPS[c], 0);
    expect(total).toBe(10_000);
  });

  it("rank payout ladder sums to 10_000 bps", () => {
    const total = RANK_PAYOUT_BPS.reduce((s, x) => s + x, 0);
    expect(total).toBe(10_000);
    expect(RANK_PAYOUT_BPS.length).toBe(TOP_N);
  });

  it("splitRevenue assigns the rounding residue to the last category", () => {
    // 401 / 4 = 100.25 → 100/100/100/101.
    const pools = splitRevenue(401);
    expect(pools.map((p) => p.pool)).toEqual([100, 100, 100, 101]);
    expect(pools.reduce((s, p) => s + p.pool, 0)).toBe(401);
  });

  it("splitRevenue returns zeros for non-positive totals", () => {
    expect(splitRevenue(0).every((p) => p.pool === 0)).toBe(true);
    expect(splitRevenue(-5).every((p) => p.pool === 0)).toBe(true);
  });

  it("distributePool fills top-N by ladder and returns residue", () => {
    const ranked = [
      { wallet: "a", score: 100 },
      { wallet: "b", score: 90 },
      { wallet: "c", score: 80 },
      { wallet: "d", score: 70 },
      { wallet: "e", score: 60 },
    ];
    const { payouts, residue } = distributePool(1000, ranked);
    expect(payouts.map((p) => p.amount)).toEqual([400, 250, 150, 100, 100]);
    expect(residue).toBe(0);
    expect(payouts[0].wallet).toBe("a");
  });

  it("distributePool forfeits unfilled ranks back to residue", () => {
    const { payouts, residue } = distributePool(1000, [
      { wallet: "a", score: 5 },
      { wallet: "b", score: 4 },
    ]);
    expect(payouts.map((p) => p.amount)).toEqual([400, 250]);
    expect(residue).toBe(350);
  });

  it("distributePool returns full residue when pool>0 but no ranked entries", () => {
    const { payouts, residue } = distributePool(500, []);
    expect(payouts).toEqual([]);
    expect(residue).toBe(500);
  });

  it("combatScore sums damage and defense", () => {
    expect(combatScore({ damage: 7, defense: 9 })).toBe(16);
  });
});
