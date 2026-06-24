/**
 * Event: delist-item (Phase 11)
 *
 * Clears a marketplace listing. For items the row's `market.listed`
 * flips back to false; for stacks (relic/consumable) the `market.amount`
 * is zeroed (no actual qty change since stacks were never moved off the
 * source row). Caller MUST own the listing.
 */
import { Types } from "mongoose";

import { connectDatabase } from "../../config/database";
import type { ListingKind } from "../../modules/marketplace/logic";
import { delistConsumableStack } from "../../modules/marketplace/consumables.repository.server";
import { insertMarketplaceLog } from "../../modules/marketplace/marketplace-logs.repository.server";
import { delistItem } from "../../modules/nft/repository.server";
import { PlayerModel } from "../../modules/players/model.server";
import { delistRelicStack } from "../../modules/quests/repository.server";

export interface DelistItemInput {
  requestId: string;
  wallet: string;
  kind: ListingKind;
  refId: string;
}

export type DelistItemResult =
  | { status: "ok"; kind: ListingKind; refId: string }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-input" }
  | { status: "not-listed" };

export async function execute(rawInput: unknown): Promise<DelistItemResult> {
  const input = rawInput as DelistItemInput;
  if (!["item", "relic", "consumable"].includes(input.kind) || !input.refId) {
    return { status: "invalid-input" };
  }

  await connectDatabase();

  const player = await PlayerModel.findOne({ wallet: input.wallet })
    .select({ accessRevoked: 1 })
    .lean<{ accessRevoked: boolean }>();
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const now = Date.now();

  if (input.kind === "item") {
    const filter = Types.ObjectId.isValid(input.refId)
      ? { _id: new Types.ObjectId(input.refId) }
      : { item_number: Number(input.refId) };
    const updated = await delistItem(filter as Record<string, unknown>, input.wallet);
    if (!updated) return { status: "not-listed" };

    await insertMarketplaceLog({
      requestId: input.requestId,
      action: "delist",
      kind: "item",
      refId: String(updated.item_number),
      seller: input.wallet,
      buyer: null,
      unitPrice: 0,
      qty: 1,
      total: 0,
      fee: 0,
      time: new Date(now),
    });
    return { status: "ok", kind: "item", refId: String(updated.item_number) };
  }

  const delistStack = input.kind === "relic" ? delistRelicStack : delistConsumableStack;
  const updated = await delistStack(input.wallet, input.refId);
  if (!updated) return { status: "not-listed" };

  await insertMarketplaceLog({
    requestId: input.requestId,
    action: "delist",
    kind: input.kind,
    refId: input.refId,
    seller: input.wallet,
    buyer: null,
    unitPrice: 0,
    qty: 0,
    total: 0,
    fee: 0,
    time: new Date(now),
  });

  return { status: "ok", kind: input.kind, refId: input.refId };
}
