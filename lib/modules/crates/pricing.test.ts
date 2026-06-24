import { describe, it, expect } from "vitest";
import { isPurchasable, quoteChest } from "./pricing";

describe("isPurchasable", () => {
  it("legendary is drop-only", () => {
    expect(isPurchasable("legendary")).toBe(false);
  });
  it.each(["common", "uncommon", "rare", "epic"] as const)(
    "%s is purchasable",
    (r) => {
      expect(isPurchasable(r)).toBe(true);
    },
  );
});

describe("quoteChest", () => {
  const feed = { price: 1500, scrap_usd: 0.0001 };
  it("common follows price_feed.price (ceil)", () => {
    expect(quoteChest("common", { ...feed, price: 1234.2 })).toBe(1235);
  });
  it("uncommon targets $10", () => {
    expect(quoteChest("uncommon", feed)).toBe(100_000);
  });
  it("rare targets $20", () => {
    expect(quoteChest("rare", feed)).toBe(200_000);
  });
  it("epic targets $35", () => {
    expect(quoteChest("epic", feed)).toBe(350_000);
  });
  it("falls back to scrap_usd=1 if feed missing", () => {
    expect(quoteChest("rare", { price: 1, scrap_usd: 0 })).toBe(20);
  });
});
