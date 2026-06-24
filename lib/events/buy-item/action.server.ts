/**
 * Event: buy-item (Phase 11)
 *
 * Settles a marketplace purchase in in-game PEARL. 5% of the total is
 * skimmed into `marketplace-treasury`; the remaining 95% credits the
 * seller. Buyer's `players.scrap` is debited atomically with a `$gte`
 * guard so concurrent buys can't overspend.
 *
 *   items (single):
 *     1. atomic claim of the listing — flips ownership in one update
 *        guarded by `{ market.listed:true, owner:seller, market.price }`
 *     2. atomic debit buyer.scrap, credit seller.scrap, skim fee
 *
 *   relic / consumable (stacked):
 *     1. atomic decrement of seller stack's `amount` and `market.amount`,
 *        guarded by both being `>= qty`
 *     2. atomic upsert credit into the buyer's stack
 *     3. settle PEARL like the item path
 *
 * If the PEARL debit fails after the listing is claimed, we roll back
 * the inventory move so an item never disappears without payment.
 */
import { Types } from "mongoose";

import { connectDatabase } from "../../config/database";
import {
  isFiniteIntegerAtLeast,
  splitFee,
  type ListingKind,
} from "../../modules/marketplace/logic";
import {
  ConsumableModel,
  MarketplaceLogModel,
  MarketplaceTreasuryModel,
} from "../../modules/marketplace/models.server";
import { ItemModel } from "../../modules/nft/models.server";
import { PlayerModel } from "../../modules/players/model.server";
import { RelicModel } from "../../modules/quests/models.server";

export interface BuyItemInput {
  requestId: string;
  wallet: string; // buyer
  kind: ListingKind;
  refId: string;
  /** item: 1. relic/consumable: how many to buy. */
  qty: number;
  /** Buyer-asserted unit price; sale rejects if the listing has changed. */
  expectedUnitPrice: number;
  /** Required for stacked goods (relic/consumable). */
  seller?: string;
}

export type BuyItemResult =
  | {
      status: "ok";
      kind: ListingKind;
      refId: string;
      qty: number;
      total: number;
      fee: number;
      sellerCredit: number;
      newScrap: number;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-input" }
  | { status: "self-buy" }
  | { status: "not-listed" }
  | { status: "price-changed" }
  | { status: "out-of-stock"; available: number }
  | { status: "insufficient-balance"; required: number; have: number };

export async function execute(rawInput: unknown): Promise<BuyItemResult> {
  const input = rawInput as BuyItemInput;
  if (
    !["item", "relic", "consumable"].includes(input.kind) ||
    !input.refId ||
    !isFiniteIntegerAtLeast(input.qty, 1) ||
    !isFiniteIntegerAtLeast(input.expectedUnitPrice, 1)
  ) {
    return { status: "invalid-input" };
  }
  if (input.kind !== "item" && !input.seller) {
    return { status: "invalid-input" };
  }

  await connectDatabase();

  const buyer = await PlayerModel.findOne({ wallet: input.wallet })
    .select({ accessRevoked: 1, scrap: 1 })
    .lean<{ accessRevoked: boolean; scrap: number }>();
  if (!buyer) return { status: "unknown-player" };
  if (buyer.accessRevoked) return { status: "access-revoked" };

  const now = Date.now();

  // -------------------- item path --------------------
  if (input.kind === "item") {
    const filter = Types.ObjectId.isValid(input.refId)
      ? { _id: new Types.ObjectId(input.refId) }
      : { item_number: Number(input.refId) };

    const listing = await ItemModel.findOne(filter).lean<{
      owner: string | null;
      market: { listed: boolean; price: number; seller: string | null };
      item_number: number;
    }>();
    if (!listing || !listing.market.listed) return { status: "not-listed" };
    if (listing.market.seller === input.wallet) return { status: "self-buy" };
    if (listing.market.price !== input.expectedUnitPrice) {
      return { status: "price-changed" };
    }

    const seller = listing.market.seller;
    if (!seller) return { status: "not-listed" };

    const total = listing.market.price; // qty 1
    const split = splitFee(total);

    if (buyer.scrap < total) {
      return {
        status: "insufficient-balance",
        required: total,
        have: buyer.scrap,
      };
    }

    // 1. Atomic listing claim — fails if anyone else grabs the listing first.
    const claimed = await ItemModel.findOneAndUpdate(
      {
        ...filter,
        owner: seller,
        "market.listed": true,
        "market.price": total,
        "market.seller": seller,
      } as Record<string, unknown>,
      {
        $set: {
          owner: input.wallet,
          equipped: false,
          "market.listed": false,
          "market.price": 0,
          "market.seller": null,
          "market.sold": now,
        },
        $inc: { version: 1 },
      },
      { new: true },
    ).lean<{ item_number: number }>();
    if (!claimed) return { status: "not-listed" };

    // 2. Settle PEARL. If the buyer debit fails, return the item to the seller.
    const debited = await PlayerModel.findOneAndUpdate(
      { wallet: input.wallet, scrap: { $gte: total } },
      { $inc: { scrap: -total, version: 1 } },
      { new: true },
    ).lean<{ scrap: number }>();
    if (!debited) {
      await ItemModel.updateOne(
        { ...filter } as Record<string, unknown>,
        {
          $set: {
            owner: seller,
            "market.listed": true,
            "market.price": total,
            "market.seller": seller,
            "market.sold": 0,
          },
          $inc: { version: 1 },
        },
      );
      return {
        status: "insufficient-balance",
        required: total,
        have: buyer.scrap,
      };
    }
    await PlayerModel.updateOne(
      { wallet: seller },
      { $inc: { scrap: split.sellerCredit, version: 1 } },
    );
    await skimFee(split.fee, total);
    await logBuy(input.requestId, "item", String(claimed.item_number), seller, input.wallet, total, 1, split.fee, now);

    return {
      status: "ok",
      kind: "item",
      refId: String(claimed.item_number),
      qty: 1,
      total,
      fee: split.fee,
      sellerCredit: split.sellerCredit,
      newScrap: debited.scrap,
    };
  }

  // -------------------- stacked path --------------------
  const Model = input.kind === "relic" ? RelicModel : ConsumableModel;
  const seller = input.seller!;
  if (seller === input.wallet) return { status: "self-buy" };

  const listing = await Model.findOne({
    wallet: seller,
    type: input.refId,
  }).lean<{
    amount: number;
    market: { listed: boolean; price: number; amount: number };
  }>();
  if (!listing || !listing.market.listed) return { status: "not-listed" };
  if (listing.market.price !== input.expectedUnitPrice) {
    return { status: "price-changed" };
  }
  if (input.qty > listing.market.amount || input.qty > listing.amount) {
    return {
      status: "out-of-stock",
      available: Math.min(listing.market.amount, listing.amount),
    };
  }

  const total = listing.market.price * input.qty;
  const split = splitFee(total);

  if (buyer.scrap < total) {
    return {
      status: "insufficient-balance",
      required: total,
      have: buyer.scrap,
    };
  }

  // 1. Atomic stack debit on seller — guards on both held and listed qty.
  const sellerStack = await Model.findOneAndUpdate(
    {
      wallet: seller,
      type: input.refId,
      "market.listed": true,
      "market.price": input.expectedUnitPrice,
      amount: { $gte: input.qty },
      "market.amount": { $gte: input.qty },
    },
    {
      $inc: { amount: -input.qty, "market.amount": -input.qty, version: 1 },
      $set: { "market.sold": now },
    },
    { new: true },
  ).lean<{ amount: number; market: { amount: number } }>();
  if (!sellerStack) {
    return { status: "out-of-stock", available: 0 };
  }
  if (sellerStack.market.amount <= 0) {
    await Model.updateOne(
      { wallet: seller, type: input.refId },
      {
        $set: {
          "market.listed": false,
          "market.amount": 0,
          "market.price": 0,
          "market.seller": null,
          "market.created": 0,
        },
      },
    );
  }

  // 2. Credit buyer's stack (upsert).
  await Model.updateOne(
    { wallet: input.wallet, type: input.refId },
    {
      $setOnInsert: {
        wallet: input.wallet,
        username: input.wallet,
        type: input.refId,
        market: {
          listed: false,
          amount: 0,
          price: 0,
          seller: null,
          created: 0,
          sold: 0,
        },
      },
      $inc: { amount: input.qty, version: 1 },
    },
    { upsert: true },
  );

  // 3. Settle PEARL. Roll back the stack move if the buyer debit fails.
  const debited = await PlayerModel.findOneAndUpdate(
    { wallet: input.wallet, scrap: { $gte: total } },
    { $inc: { scrap: -total, version: 1 } },
    { new: true },
  ).lean<{ scrap: number }>();
  if (!debited) {
    await Model.updateOne(
      { wallet: input.wallet, type: input.refId },
      { $inc: { amount: -input.qty, version: 1 } },
    );
    await Model.updateOne(
      { wallet: seller, type: input.refId },
      {
        $inc: {
          amount: input.qty,
          "market.amount": input.qty,
          version: 1,
        },
      },
    );
    return {
      status: "insufficient-balance",
      required: total,
      have: buyer.scrap,
    };
  }
  await PlayerModel.updateOne(
    { wallet: seller },
    { $inc: { scrap: split.sellerCredit, version: 1 } },
  );
  await skimFee(split.fee, total);
  await logBuy(
    input.requestId,
    input.kind,
    input.refId,
    seller,
    input.wallet,
    input.expectedUnitPrice,
    input.qty,
    split.fee,
    now,
  );

  return {
    status: "ok",
    kind: input.kind,
    refId: input.refId,
    qty: input.qty,
    total,
    fee: split.fee,
    sellerCredit: split.sellerCredit,
    newScrap: debited.scrap,
  };
}

async function skimFee(fee: number, total: number): Promise<void> {
  await MarketplaceTreasuryModel.updateOne(
    { key: "fees" },
    {
      $setOnInsert: { key: "fees" },
      $inc: { balance: fee, lifetimeFees: fee, lifetimeVolume: total },
    },
    { upsert: true },
  );
}

async function logBuy(
  requestId: string,
  kind: ListingKind,
  refId: string,
  seller: string,
  buyer: string,
  unitPrice: number,
  qty: number,
  fee: number,
  now: number,
): Promise<void> {
  await MarketplaceLogModel.create({
    requestId,
    action: "buy",
    kind,
    refId,
    seller,
    buyer,
    unitPrice,
    qty,
    total: unitPrice * qty,
    fee,
    time: new Date(now),
  }).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });
}
