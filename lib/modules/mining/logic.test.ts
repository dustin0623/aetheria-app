import { describe, it, expect } from "vitest";
import {
  computeMineRate,
  computeDecayMultiplier,
  computeCurrentPearl,
} from "./logic";

describe("mining/logic", () => {
  it("husbandry level 1 yields ~8 PEARL/day", () => {
    const ratePerSec = computeMineRate(1);
    const perDay = ratePerSec * 86_400;
    expect(perDay).toBeCloseTo(8, 5);
  });

  it("rate grows with husbandry below the softcap", () => {
    expect(computeMineRate(50)).toBeGreaterThan(computeMineRate(10));
    expect(computeMineRate(300)).toBeGreaterThan(computeMineRate(100));
  });

  it("softcap reduces marginal gain above 333", () => {
    const below = computeMineRate(333) - computeMineRate(332);
    const above = computeMineRate(500) - computeMineRate(499);
    expect(above).toBeLessThan(below);
  });

  it("decay multiplier is 1 within the grace day", () => {
    expect(computeDecayMultiplier(Date.now())).toBe(1);
    expect(computeDecayMultiplier(Date.now() - 12 * 3_600_000)).toBe(1);
  });

  it("decay multiplier floors at 25%", () => {
    const veryOld = Date.now() - 365 * 86_400_000;
    expect(computeDecayMultiplier(veryOld)).toBe(0.25);
  });

  it("computeCurrentPearl is capped by stash size", () => {
    const user = {
      stats: { engineering: 1 },
      last_upgrade_time: Date.now(),
      scrap: 100,
      cooldown: Date.now() - 86_400_000,
      hiveEngineStake: 0,
    };
    // stash = stake + 1 = 1
    expect(computeCurrentPearl(user)).toBe(1);
  });
});
