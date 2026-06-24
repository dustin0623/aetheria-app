/**
 * Phase 12 — Leaderboard rewards pure logic.
 *
 * Splits treasury revenue across four leaderboard categories
 * (port of TerraCore's `services/lb-rewards/cycle.js` split formula,
 * re-themed to Mareth) and distributes each category's pool across the
 * top-N wallets by a weighted ladder.
 *
 * All math is integer PEARL (whole-token resolution). Rounding favours
 * the lower ranks so the total never exceeds the pool, and the residue
 * from rounding stays in the leaderboard treasury for the next cycle.
 */

export type CategoryKey = "husbandry" | "tide-strength" | "vault" | "raids";

/** 25 / 25 / 25 / 25 — equal-share split documented in Phase 12. */
export const CATEGORY_SPLIT_BPS: Record<CategoryKey, number> = {
  husbandry: 2500,
  "tide-strength": 2500,
  vault: 2500,
  raids: 2500,
};

export const CATEGORIES: CategoryKey[] = [
  "husbandry",
  "tide-strength",
  "vault",
  "raids",
];

/**
 * Top-N payout ladder (basis points, sums to 10_000).
 * 1st 40% / 2nd 25% / 3rd 15% / 4th 10% / 5th 10%.
 */
export const RANK_PAYOUT_BPS: number[] = [4000, 2500, 1500, 1000, 1000];
export const TOP_N = RANK_PAYOUT_BPS.length;

/** Floor revenue under which a cycle skips payout entirely. */
export const MIN_CYCLE_REVENUE = 1;

export interface CategoryPool {
  category: CategoryKey;
  pool: number;
}

/**
 * Split a revenue total across categories. The last category absorbs the
 * rounding residue so `sum(pools) === total`.
 */
export function splitRevenue(total: number): CategoryPool[] {
  if (!Number.isFinite(total) || total <= 0) {
    return CATEGORIES.map((c) => ({ category: c, pool: 0 }));
  }
  const out: CategoryPool[] = [];
  let allocated = 0;
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    const isLast = i === CATEGORIES.length - 1;
    const pool = isLast
      ? total - allocated
      : Math.floor((total * CATEGORY_SPLIT_BPS[c]) / 10_000);
    allocated += pool;
    out.push({ category: c, pool });
  }
  return out;
}

export interface RankedWallet {
  wallet: string;
  score: number;
}

export interface RankPayout {
  rank: number;
  wallet: string;
  score: number;
  amount: number;
}

/**
 * Distribute one category's pool across its ranked top-N. Unfilled ranks
 * forfeit their share back to the pool residue (returned alongside the
 * payouts list so the cycle can roll it forward).
 */
export function distributePool(
  pool: number,
  ranked: RankedWallet[],
): { payouts: RankPayout[]; residue: number } {
  if (pool <= 0 || ranked.length === 0) {
    return { payouts: [], residue: pool > 0 ? pool : 0 };
  }
  const top = ranked.slice(0, TOP_N);
  const payouts: RankPayout[] = [];
  let allocated = 0;
  for (let i = 0; i < top.length; i++) {
    const bps = RANK_PAYOUT_BPS[i];
    const amount = Math.floor((pool * bps) / 10_000);
    payouts.push({
      rank: i + 1,
      wallet: top[i].wallet,
      score: top[i].score,
      amount,
    });
    allocated += amount;
  }
  return { payouts, residue: pool - allocated };
}

/** Combat score used by the Tide Strength leaderboard. */
export function combatScore(stats: {
  damage: number;
  defense: number;
}): number {
  return (stats.damage ?? 0) + (stats.defense ?? 0);
}
