/**
 * Event: list-item (Phase 11)
 *
 * Lists an item, relic stack, or consumable stack on the in-game
 * marketplace. PEARL prices only (integer). Listings live on the source
 * row's `market` subdoc.
 *
 *   kind:'item'        → flips items.market on a single item_number
 *   kind:'relic'       → reserves up to qty of relics.<type>.amount
 *   kind:'consumable'  → reserves up to qty of consumables.<type>.amount
 *
 * Idempotent on `requestId` via the marketplace-logs unique index. Every
 * write path enforces the listing floor (`meetsListingFloor`) so dust
 * orders can't reach the book.
 */
import { Types } from "mongoose";

import { connectDatabase } from "../../config/database";
import {
  isFiniteIntegerAtLeast,
  meetsListingFloor,
  type ListingKind,
} from "../../modules/marketplace/logic";
import {
  ConsumableModel,
  MarketplaceLogModel,
} from "../../modules/marketplace/models.server";
import { ItemModel } from "../../modules/nft/models.server";
import { PlayerModel } from "../../modules/players/model.server";
import { RelicModel } from "../../modules/quests/models.server";

export interface ListItemInput {
  requestId: string;
  wallet: string;
  kind: ListingKind;
  /** item: item_number (string). relic/consumable: type key. */
  refId: string;
  unitPrice: number;
  qty: number;
}

export type ListItemResult =
  | {
      status: "ok";
      kind: ListingKind;
      refId: string;
      listedQty: number;
      unitPrice: number;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-input" }
  | { status: "below-floor" }
  | { status: "not-found" }
  | { status: "already-listed" }
  | { status: "equipped-or-salvaged" };

export async function execute(rawInput: unknown): Promise<ListItemResult> {
  const input = rawInput as ListItemInput;
  if (
    !["item", "relic", "consumable"].includes(input.kind) ||
    !input.refId ||
    !isFiniteIntegerAtLeast(input.unitPrice, 1) ||
    !isFiniteIntegerAtLeast(input.qty, 1)
  ) {
    return { status: "invalid-input" };
  }
  if (!meetsListingFloor(input.unitPrice, input.qty)) {
    return { status: "below-floor" };
  }

  await connectDatabase();

  const player = await PlayerModel.findOne({ wallet: input.wallet })
    .select({ username: 1, accessRevoked: 1 })
    .lean<{ username: string; accessRevoked: boolean }>();
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const now = Date.now();

  if (input.kind === "item") {
    if (!Types.ObjectId.isValid(input.refId) && Number.isNaN(Number(input.refId))) {
      return { status: "invalid-input" };
    }
    const filter = Types.ObjectId.isValid(input.refId)
      ? { _id: new Types.ObjectId(input.refId) }
      : { item_number: Number(input.refId) };

    const updated = await ItemModel.findOneAndUpdate(
      {
        ...filter,
        owner: input.wallet,
        equipped: false,
        salvaged: false,
        burnt: false,
        "market.listed": false,
      } as Record<string, unknown>,
      {
        $set: {
          "market.listed": true,
          "market.price": input.unitPrice,
          "market.seller": input.wallet,
          "market.created": now,
        },
        $inc: { version: 1 },
      },
      { new: true },
    ).lean<{ item_number: number }>();
    if (!updated) {
      // Differentiate not-found vs equipped/salvaged for clearer UI.
      const raw = await ItemModel.findOne({
        ...filter,
        owner: input.wallet,
      }).lean<{ equipped: boolean; salvaged: boolean; market: { listed: boolean } }>();
      if (!raw) return { status: "not-found" };
      if (raw.equipped || raw.salvaged) return { status: "equipped-or-salvaged" };
      if (raw.market.listed) return { status: "already-listed" };
      return { status: "not-found" };
    }
    await MarketplaceLogModel.create({
      requestId: input.requestId,
      action: "list",
      kind: "item",
      refId: String(updated.item_number),
      seller: input.wallet,
      buyer: null,
      unitPrice: input.unitPrice,
      qty: 1,
      total: input.unitPrice,
      fee: 0,
      time: new Date(now),
    }).catch((err: { code?: number }) => {
      if (err?.code !== 11000) throw err;
    });
    return {
      status: "ok",
      kind: "item",
      refId: String(updated.item_number),
      listedQty: 1,
      unitPrice: input.unitPrice,
    };
  }

  // ----- relic / consumable: reserve up to qty into market.amount -----
  const Model = input.kind === "relic" ? RelicModel : ConsumableModel;
  const row = await Model.findOne({
    wallet: input.wallet,
    type: input.refId,
  }).lean<{ amount: number; market: { listed: boolean; amount: number } }>();
  if (!row || row.amount <= 0) return { status: "not-found" };

  const baseListed = row.market.listed ? row.market.amount : 0;
  const targetAmount = Math.min(baseListed + input.qty, row.amount);
  if (!meetsListingFloor(input.unitPrice, targetAmount)) {
    return { status: "below-floor" };
  }

  await Model.updateOne(
    { wallet: input.wallet, type: input.refId },
    {
      $set: {
        "market.listed": true,
        "market.amount": targetAmount,
        "market.price": input.unitPrice,
        "market.seller": input.wallet,
        "market.created": now,
      },
      $inc: { version: 1 },
    },
  );

  await MarketplaceLogModel.create({
    requestId: input.requestId,
    action: "list",
    kind: input.kind,
    refId: input.refId,
    seller: input.wallet,
    buyer: null,
    unitPrice: input.unitPrice,
    qty: targetAmount,
    total: input.unitPrice * targetAmount,
    fee: 0,
    time: new Date(now),
  }).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });

  return {
    status: "ok",
    kind: input.kind,
    refId: input.refId,
    listedQty: targetAmount,
    unitPrice: input.unitPrice,
  };
}
