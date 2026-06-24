import { describe, expect, it } from "vitest";
import {
  FEE_DENOMINATOR,
  MARKETPLACE_FEE_BPS,
  MIN_LISTING_PEARL,
  meetsListingFloor,
  quoteTotal,
  splitFee,
} from "./logic";

describe("marketplace fee math", () => {
  it("5% of 10000 is 500 / seller gets 9500", () => {
    expect(splitFee(10_000)).toEqual({
      total: 10_000,
      fee: 500,
      sellerCredit: 9_500,
    });
  });

  it("rounds the fee down (favors seller credit)", () => {
    // 999 * 500 / 10000 = 49.95 → fee 49, seller 950
    expect(splitFee(999)).toEqual({ total: 999, fee: 49, sellerCredit: 950 });
  });

  it("fee is exactly MARKETPLACE_FEE_BPS / FEE_DENOMINATOR", () => {
    expect(MARKETPLACE_FEE_BPS / FEE_DENOMINATOR).toBe(0.05);
  });

  it("rejects invalid totals", () => {
    expect(() => splitFee(0)).toThrow();
    expect(() => splitFee(-1)).toThrow();
    expect(() => splitFee(1.5)).toThrow();
    expect(() => splitFee(Number.NaN)).toThrow();
  });
});

describe("marketplace quote / floor", () => {
  it("quoteTotal multiplies unit price by qty", () => {
    expect(quoteTotal(7, 3)).toBe(21);
  });

  it("requires positive-integer inputs", () => {
    expect(() => quoteTotal(0, 1)).toThrow();
    expect(() => quoteTotal(1, 0)).toThrow();
    expect(() => quoteTotal(1.1, 1)).toThrow();
  });

  it("meetsListingFloor uses MIN_LISTING_PEARL on the total", () => {
    expect(meetsListingFloor(MIN_LISTING_PEARL, 1)).toBe(true);
    // sub-floor unit price requires qty to lift total above MIN_LISTING_PEARL
    expect(meetsListingFloor(1, MIN_LISTING_PEARL)).toBe(true);
    // total = unitPrice * qty; unit price = 1, qty below floor → throws if floor>1
    // floor is currently 1, so 1*1 = 1 still meets it. Sanity check the boundary:
    expect(meetsListingFloor(MIN_LISTING_PEARL + 1, 1)).toBe(true);
  });
});
