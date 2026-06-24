/**
 * Phase 11 — Marketplace pure logic.
 *
 * Marketplace settles in in-game PEARL (the player's `scrap` balance —
 * the field name is preserved from Phase 4 for log/schema stability).
 * 5% of every sale is skimmed into a treasury fees accumulator; the
 * remaining 95% credits the seller's `scrap`. No on-chain transfer.
 */

/** Treasury skim — kept identical to TerraCore's 5% marketplace fee. */
export const MARKETPLACE_FEE_BPS = 500;
export const FEE_DENOMINATOR = 10_000;

/**
 * Minimum total PEARL value of a listing. Mirrors the 0.05 HIVE floor
 * from TerraCore (`marketplace.js`) — rescaled to 1 PEARL so dust
 * listings can't clog the order book. Tuned via the price oracle in
 * Phase 12 once a live PEARL/USD feed lands.
 */
export const MIN_LISTING_PEARL = 1;

export type ListingKind = "item" | "relic" | "consumable";

export interface FeeSplit {
  total: number;
  fee: number;
  sellerCredit: number;
}

/** Split a sale into (fee, seller credit). Integer PEARL only. */
export function splitFee(total: number): FeeSplit {
  if (!isFiniteIntegerAtLeast(total, 1)) {
    throw new Error(`splitFee: invalid total ${total}`);
  }
  const fee = Math.floor((total * MARKETPLACE_FEE_BPS) / FEE_DENOMINATOR);
  return { total, fee, sellerCredit: total - fee };
}

/** Reject NaN/Infinity, non-integers, and values below `min`. */
export function isFiniteIntegerAtLeast(n: unknown, min: number): n is number {
  return (
    typeof n === "number" &&
    Number.isFinite(n) &&
    Math.floor(n) === n &&
    n >= min
  );
}

/** Total cost of buying `qty` units at `unitPrice`. */
export function quoteTotal(unitPrice: number, qty: number): number {
  if (!isFiniteIntegerAtLeast(unitPrice, 1)) {
    throw new Error("quoteTotal: unitPrice must be a positive integer");
  }
  if (!isFiniteIntegerAtLeast(qty, 1)) {
    throw new Error("quoteTotal: qty must be a positive integer");
  }
  return unitPrice * qty;
}

/** A listing is buyable iff the total value clears the floor. */
export function meetsListingFloor(unitPrice: number, qty: number): boolean {
  return quoteTotal(unitPrice, qty) >= MIN_LISTING_PEARL;
}
