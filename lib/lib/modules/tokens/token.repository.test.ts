import { describe, it, expect } from "vitest";
import { toRawAmount } from "./token.repository.server";

describe("toRawAmount", () => {
  it("scales by mint decimals", () => {
    expect(toRawAmount(1, 6)).toBe(1_000_000n);
    expect(toRawAmount(12.5, 6)).toBe(12_500_000n);
    expect(toRawAmount(0.000001, 6)).toBe(1n);
  });

  it("rounds float drift at the smallest unit", () => {
    // 0.1 + 0.2 style drift — must not produce 12499999n
    expect(toRawAmount(0.1 + 0.2, 6)).toBe(300_000n);
  });

  it("rejects invalid amounts", () => {
    expect(() => toRawAmount(-1, 6)).toThrow();
    expect(() => toRawAmount(NaN, 6)).toThrow();
    expect(() => toRawAmount(Infinity, 6)).toThrow();
  });
});
