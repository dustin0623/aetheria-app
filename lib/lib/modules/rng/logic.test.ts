import { describe, it, expect } from "vitest";
import { rollDice, adjustedRoll, generateRandomNumber } from "./logic";

describe("rng/logic", () => {
  it("rollDice is deterministic for the same seed", () => {
    const a = rollDice("abc@1@0");
    const b = rollDice("abc@1@0");
    expect(a).toBe(b);
  });

  it("rollDice produces different values for different seeds", () => {
    expect(rollDice("seed-1")).not.toBe(rollDice("seed-2"));
  });

  it("rollDice respects lower bound", () => {
    for (let i = 0; i < 50; i++) {
      const r = rollDice(`s-${i}`, 0.1, 1);
      expect(r).toBeGreaterThanOrEqual(0.1);
      expect(r).toBeLessThanOrEqual(1);
    }
  });

  it("adjustedRoll clamps to [0, 1]", () => {
    expect(adjustedRoll("x", 2)).toBe(1);
    expect(adjustedRoll("x", -2)).toBe(0);
  });

  it("generateRandomNumber stays in range and is deterministic", () => {
    const a = generateRandomNumber("seed", 1, 10);
    const b = generateRandomNumber("seed", 1, 10);
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(1);
    expect(a).toBeLessThanOrEqual(10);
  });
});
