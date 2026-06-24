/**
 * Chest pricing — translated from the Phase 8 spec
 * (see src/content/mareth-implementation.md → "Buying chests").
 *
 *   Common    → price_feed.price (dynamic, PEARL)
 *   Uncommon  → ceil(10 / scrap_usd) PEARL  (target $10)
 *   Rare      → ceil(20 / scrap_usd) PEARL  (target $20)
 *   Epic      → ceil(35 / scrap_usd) PEARL  (target $35)
 *   Legendary → not purchasable, drop-only
 */
import type { CrateRarity } from "./crate-loot";

export interface PriceFeed {
  /** PEARL price of a common chest (dynamic, set by oracle). */
  price: number;
  /** USD value of 1 PEARL — used to scale the higher-tier prices. */
  scrap_usd: number;
}

export type PurchasableRarity = Exclude<CrateRarity, "legendary">;

export function isPurchasable(rarity: CrateRarity): rarity is PurchasableRarity {
  return rarity !== "legendary";
}

export function quoteChest(
  rarity: PurchasableRarity,
  feed: PriceFeed,
): number {
  if (rarity === "common") return Math.max(1, Math.ceil(feed.price));
  const usd = feed.scrap_usd > 0 ? feed.scrap_usd : 1;
  switch (rarity) {
    case "uncommon":
      return Math.max(1, Math.ceil(10 / usd));
    case "rare":
      return Math.max(1, Math.ceil(20 / usd));
    case "epic":
      return Math.max(1, Math.ceil(35 / usd));
  }
}
