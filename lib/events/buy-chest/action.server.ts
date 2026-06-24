/**
 * Event: buy-chest (Phase 8)
 *
 * Burns PEARL from the player's in-game balance (`players.scrap`) at a
 * price derived from the `price-feed` oracle, then mints a Sealed Chest
 * row in `crates` owned by the wallet. Legendary chests are drop-only
 * (hunt rewards) and rejected here.
 *
 *   1. Validate rarity, load price feed, compute price.
 *   2. Atomic `findOneAndUpdate` on the player with `scrap: { $gte }`
 *      guard. If it returns null we either don't have enough or the
 *      player doesn't exist — both surface as `insufficient-balance`
 *      / `unknown-player`.
 *   3. Bump the global crate counter, insert the crate, write a
 *      `nft-drops` audit row.
 *
 * `players.last_upgrade_time` is reset on purchase so mining-decay
 * starts over (matches TerraCore's behaviour from the spec).
 */
import { connectDatabase } from "../../config/database";
import { creditRevenue } from "../../modules/revenue-treasury/repository.server";
import { findLivePriceFeed } from "../../modules/price-feed/repository.server";
import { createCrate } from "../../modules/crates/repository.server";
import { insertNftDrop } from "../../modules/nft-drops/repository.server";
import { nextCrateNumber } from "../../modules/crate-count/repository.server";
import {
  isPurchasable,
  quoteChest,
  type PurchasableRarity,
} from "../../modules/crates/pricing";
import {
  debitPearlReturningBalance,
  findPlayerAccessAndScrap,
} from "../../modules/players/repository.server";

const ALLOWED: PurchasableRarity[] = ["common", "uncommon", "rare", "epic"];

export interface BuyChestInput {
  requestId: string;
  wallet: string;
  rarity: string;
}

export type BuyChestResult =
  | {
      status: "ok";
      item_number: number;
      rarity: PurchasableRarity;
      pricePearl: number;
      newScrap: number;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-rarity" }
  | { status: "not-purchasable" }
  | { status: "insufficient-balance"; required: number; have: number };

export async function execute(input: BuyChestInput): Promise<BuyChestResult> {
  if (!ALLOWED.includes(input.rarity as PurchasableRarity)) {
    return isPurchasable(input.rarity as PurchasableRarity)
      ? { status: "invalid-rarity" }
      : { status: "not-purchasable" };
  }
  const rarity = input.rarity as PurchasableRarity;

  await connectDatabase();

  const feed = await findLivePriceFeed();
  const price = quoteChest(rarity, {
    price: feed?.price ?? 1000,
    scrap_usd: feed?.scrap_usd ?? 0.0001,
  });

  // Atomic debit with scrap floor check.
  const now = Date.now();
  const debited = await debitPearlReturningBalance(input.wallet, price);

  if (!debited) {
    const player = await findPlayerAccessAndScrap(input.wallet);
    if (!player) return { status: "unknown-player" };
    if (player.accessRevoked) return { status: "access-revoked" };
    return {
      status: "insufficient-balance",
      required: price,
      have: player.scrap ?? 0,
    };
  }

  // Bump global crate counter — serialised item_number via repository.
  const item_number = await nextCrateNumber();

  const name =
    rarity.charAt(0).toUpperCase() + rarity.slice(1) + " Sealed Chest";

  await createCrate({
    item_number,
    name,
    rarity,
    owner: input.wallet,
    image: `ipfs://mareth/chest/${rarity}.png`,
    source: "purchase",
  });

  await insertNftDrop({
    requestId: input.requestId,
    item_number,
    name,
    rarity,
    owner: input.wallet,
    source: "purchase",
  });

  // Phase 12 — record revenue for the leaderboard rewards cycle.
  await creditRevenue("chest", price);


  return {
    status: "ok",
    item_number,
    rarity,
    pricePearl: price,
    newScrap: debited.scrap,
  };
}
