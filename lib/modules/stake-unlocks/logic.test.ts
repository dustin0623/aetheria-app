import { describe, expect, it } from "vitest";
import {
  UNSTAKE_COOLDOWN_MS,
  computeAvailableAt,
  isValidAmount,
  nextMaturityAt,
  sumMatured,
} from "./logic";

describe("staking logic", () => {
  it("cooldown is exactly 7 days", () => {
    expect(UNSTAKE_COOLDOWN_MS).toBe(604800000);
    expect(computeAvailableAt(1000)).toBe(1000 + 604800000);
  });

  it("sumMatured skips claimed and not-yet-mature unlocks", () => {
    const now = 10_000;
    const u = [
      { amount: 5, availableAt: 9_000, claimed: false }, // matured
      { amount: 8, availableAt: 9_000, claimed: true }, // already claimed
      { amount: 3, availableAt: 11_000, claimed: false }, // still pending
      { amount: 4, availableAt: 10_000, claimed: false }, // exactly now
    ];
    expect(sumMatured(u, now)).toBe(9);
  });

  it("nextMaturityAt returns earliest pending unlock", () => {
    const now = 100;
    expect(nextMaturityAt([], now)).toBeNull();
    expect(
      nextMaturityAt(
        [
          { amount: 1, availableAt: 200, claimed: false },
          { amount: 2, availableAt: 150, claimed: false },
          { amount: 3, availableAt: 90, claimed: false }, // already matured
        ],
        now,
      ),
    ).toBe(150);
  });

  it("isValidAmount rejects non-positive integers", () => {
    expect(isValidAmount(10)).toBe(true);
    expect(isValidAmount(0)).toBe(false);
    expect(isValidAmount(-1)).toBe(false);
    expect(isValidAmount(1.5)).toBe(false);
    expect(isValidAmount("10")).toBe(false);
    expect(isValidAmount(Number.NaN)).toBe(false);
    expect(isValidAmount(Number.POSITIVE_INFINITY)).toBe(false);
  });
});
