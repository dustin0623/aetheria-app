import { describe, it, expect } from "vitest";
import { quoteUpgrade } from "./logic";

describe("quoteUpgrade — husbandry", () => {
  it.each([
    [1, 1],
    [5, 25],
    [10, 100],
    [20, 400],
    [50, 2500],
    [100, 10000],
    [333, 110889],
  ])("engineering=%i → cost %i", (cur, expected) => {
    const q = quoteUpgrade("husbandry", cur);
    expect(q.cost).toBe(expected);
    expect(q.increment).toBe(1);
    expect(q.statField).toBe("stats.engineering");
  });
});

describe("quoteUpgrade — tide strength / shell armor", () => {
  it.each([
    [10, 1],
    [20, 4],
    [50, 25],
    [100, 100],
    [200, 400],
  ])("damage=%i → cost %i", (cur, expected) => {
    expect(quoteUpgrade("tide-strength", cur).cost).toBe(expected);
    expect(quoteUpgrade("shell-armor", cur).cost).toBe(expected);
  });

  it("increments by 10", () => {
    expect(quoteUpgrade("tide-strength", 100).increment).toBe(10);
    expect(quoteUpgrade("shell-armor", 100).increment).toBe(10);
  });
});

describe("quoteUpgrade — depth blessing", () => {
  it("is 1:1 in PEARL → favor", () => {
    const q = quoteUpgrade("depth-blessing", 0, 25);
    expect(q.cost).toBe(25);
    expect(q.increment).toBe(25);
    expect(q.statField).toBe("favor");
  });

  it("rejects sub-1 quantities by flooring to 1", () => {
    const q = quoteUpgrade("depth-blessing", 0, 0.4);
    expect(q.cost).toBe(1);
  });
});
