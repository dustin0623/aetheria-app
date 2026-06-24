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
  findConsumableStack,
  setConsumableListing,
} from "../../modules/marketplace/consumables.repository.server";
import { insertMarketplaceLog } from "../../modules/marketplace/marketplace-logs.repository.server";
import {
  findRawItemListing,
  listItem,
} from "../../modules/nft/repository.server";
import { PlayerModel } from "../../modules/players/model.server";
import {
  findRelicStack,
  setRelicListing,
} from "../../modules/quests/repository.server";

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

    const updated = await listItem(
      filter as Record<string, unknown>,
      input.wallet,
      input.unitPrice,
      now,
    );
    if (!updated) {
      // Differentiate not-found vs equipped/salvaged for clearer UI.
      const raw = await findRawItemListing(
        filter as Record<string, unknown>,
        input.wallet,
      );
      if (!raw) return { status: "not-found" };
      if (raw.equipped || raw.salvaged) return { status: "equipped-or-salvaged" };
      if (raw.market.listed) return { status: "already-listed" };
      return { status: "not-found" };
    }
    await insertMarketplaceLog({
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
  const findStack = input.kind === "relic" ? findRelicStack : findConsumableStack;
  const setListing = input.kind === "relic" ? setRelicListing : setConsumableListing;
  const row = await findStack(input.wallet, input.refId);
  if (!row || row.amount <= 0) return { status: "not-found" };

  const baseListed = row.market.listed ? row.market.amount : 0;
  const targetAmount = Math.min(baseListed + input.qty, row.amount);
  if (!meetsListingFloor(input.unitPrice, targetAmount)) {
    return { status: "below-floor" };
  }

  await setListing(input.wallet, input.refId, input.unitPrice, targetAmount, now);

  await insertMarketplaceLog({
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
  });

  return {
    status: "ok",
    kind: input.kind,
    refId: input.refId,
    listedQty: targetAmount,
    unitPrice: input.unitPrice,
  };
}
