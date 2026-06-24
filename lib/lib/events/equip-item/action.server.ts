/**
 * Event: equip-item (Phase 8)
 *
 * Equips an owned item into its type slot on the player. If a different
 * item is already equipped in that slot, it is unequipped atomically
 * (its `items.equipped` flag flips to false) before the new one mounts.
 *
 * Cannot equip: salvaged items, listed items, items the caller doesn't own.
 *
 *   1. Read & validate the target item.
 *   2. Unequip any prior item in that slot.
 *   3. Equip the new one — mirror the rolled attributes into the
 *      player's `items[type]` slot for fast stat lookups.
 */
import { Types } from "mongoose";
import { connectDatabase } from "../../config/database";
import { ItemModel } from "../../modules/nft/models.server";
import { PlayerModel } from "../../modules/players/model.server";
import type { ItemType } from "../../modules/nft/crate-loot";

export interface EquipItemInput {
  wallet: string;
  itemId: string;
}

export type EquipItemResult =
  | {
      status: "ok";
      item_number: number;
      slot: ItemType;
      unequippedItemNumber: number | null;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-item-id" }
  | { status: "item-not-found" }
  | { status: "item-not-equippable" };

export async function execute(input: EquipItemInput): Promise<EquipItemResult> {
  if (!Types.ObjectId.isValid(input.itemId)) {
    return { status: "invalid-item-id" };
  }

  await connectDatabase();

  const player = await PlayerModel.findOne({ wallet: input.wallet }).lean<{
    accessRevoked: boolean;
    items: Record<string, { item_number?: number; item_equipped?: boolean }>;
  }>();
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const item = await ItemModel.findOne({
    _id: new Types.ObjectId(input.itemId),
    owner: input.wallet,
  }).lean<{
    item_number: number;
    id: number;
    type: ItemType;
    rarity: string;
    salvaged: boolean;
    burnt: boolean;
    equipped: boolean;
    level: number;
    market: { listed: boolean };
    attributes: {
      damage: number;
      defense: number;
      engineering: number;
      dodge: number;
      crit: number;
      luck: number;
    };
  }>();

  if (!item) return { status: "item-not-found" };
  if (item.salvaged || item.burnt || item.market.listed) {
    return { status: "item-not-equippable" };
  }

  const slot: ItemType = item.type;
  const existing = player.items?.[slot];
  let unequippedItemNumber: number | null = null;

  if (
    existing &&
    existing.item_equipped &&
    typeof existing.item_number === "number" &&
    existing.item_number !== item.item_number
  ) {
    await ItemModel.updateOne(
      { item_number: existing.item_number },
      { $set: { equipped: false }, $inc: { version: 1 } },
    );
    unequippedItemNumber = existing.item_number;
  }

  await PlayerModel.updateOne(
    { wallet: input.wallet },
    {
      $set: {
        [`items.${slot}`]: {
          item_number: item.item_number,
          item_id: item.id,
          item_equipped: true,
          rarity: item.rarity,
          level: item.level,
          attributes: item.attributes,
        },
      },
      $inc: { version: 1 },
    },
  );

  await ItemModel.updateOne(
    { _id: new Types.ObjectId(input.itemId) },
    { $set: { equipped: true }, $inc: { version: 1 } },
  );

  return {
    status: "ok",
    item_number: item.item_number,
    slot,
    unequippedItemNumber,
  };
}
