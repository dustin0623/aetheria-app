import { describe, expect, it } from "vitest";
import seedrandom from "seedrandom";

import {
  RARITY_BUMP,
  RARITY_ORDER,
  computeDrawCount,
  computeEffectiveRoll,
  computeInvestmentFactor,
  drawAmount,
  getAffinityBonus,
  getLootTable,
  weightedDraw,
  r2,
} from "./loot";

describe("quest loot — getLootTable", () => {
  it("T1 combat collapses legendary to zero weight", () => {
    const t1 = getLootTable("combat", 1);
    expect(t1.find((e) => e.rarity === "legendary")?.w).toBe(0);
    expect(t1.find((e) => e.rarity === "common")!.w).toBeGreaterThan(0);
  });

  it("T5 fortune boosts legendary above T1", () => {
    const t1 = getLootTable("fortune", 1).find((e) => e.rarity === "legendary")!.w;
    const t5 = getLootTable("fortune", 5).find((e) => e.rarity === "legendary")!.w;
    expect(t5).toBeGreaterThan(t1);
  });
});

describe("quest loot — RNG draws", () => {
  it("weightedDraw is deterministic per seed", () => {
    const table = getLootTable("combat", 3);
    const a = weightedDraw(seedrandom("seed-1"), table);
    const b = weightedDraw(seedrandom("seed-1"), table);
    expect(a).toBe(b);
    expect(RARITY_ORDER).toContain(a);
  });

  it("drawAmount stays within bounds for tier 5", () => {
    for (let i = 0; i < 50; i++) {
      const v = drawAmount(seedrandom(`amt-${i}`), "legendary", 5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("quest loot — effective roll & draw count", () => {
  it("statMod caps at 0.75 multiplier", () => {
    const overpowered = computeEffectiveRoll(100, 10000, 10, null);
    expect(overpowered).toBeLessThanOrEqual(100 * 1.75 + 8);
  });

  it("low roll halves base draws", () => {
    const info = computeDrawCount(20, 4);
    expect(info.drawCount).toBe(2);
    expect(info.guaranteedLegendary).toBe(false);
  });

  it("175+ roll guarantees a legendary draw", () => {
    const info = computeDrawCount(180, 2);
    expect(info.guaranteedLegendary).toBe(true);
    expect(info.drawCount).toBe(6);
  });
});

describe("quest loot — investment factor", () => {
  it("returns the floor for ungeared", () => {
    const f = computeInvestmentFactor(null, 0);
    expect(f).toBe(0.3);
  });

  it("returns 1.0 for fully geared legendary L10", () => {
    const f = computeInvestmentFactor("legendary", 10);
    expect(f).toBeCloseTo(1.0, 5);
  });

  it("scales between rare-L1 and rare-L10", () => {
    const low = computeInvestmentFactor("rare", 1);
    const high = computeInvestmentFactor("rare", 10);
    expect(high).toBeGreaterThan(low);
  });
});

describe("quest loot — misc", () => {
  it("getAffinityBonus caps at 1.0", () => {
    expect(getAffinityBonus(99)).toBe(1.0);
    expect(getAffinityBonus(0)).toBe(0);
    expect(getAffinityBonus(0.1)).toBeCloseTo(0.4, 5);
  });

  it("RARITY_BUMP forms a one-step ladder", () => {
    expect(RARITY_BUMP.common).toBe("uncommon");
    expect(RARITY_BUMP.legendary).toBe("legendary");
  });

  it("r2 rounds to 2 decimals", () => {
    expect(r2(1.23456)).toBe(1.23);
    expect(r2(0.005)).toBe(0.01);
  });
});
