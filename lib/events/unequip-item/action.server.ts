/**
 * Event: unequip-item (Phase 8)
 *
 * Detaches an item from its slot on the player and flips the item's
 * `equipped` flag. Idempotent — calling on an item that is not equipped
 * returns `not-equipped` without side effects.
 */
import { Types } from "mongoose";
import { connectDatabase } from "../../config/database";
import {
  findItemForUnequip,
  setItemEquipped,
} from "../../modules/items/repository.server";
import {
  findPlayerAccessAndScrap,
  updatePlayerSlot,
} from "../../modules/players/repository.server";
import type { ItemType } from "../../modules/nft/crate-loot";

export interface UnequipItemInput {
  wallet: string;
  itemId: string;
}

export type UnequipItemResult =
  | { status: "ok"; item_number: number; slot: ItemType }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-item-id" }
  | { status: "item-not-found" }
  | { status: "not-equipped" };

const ZERO_ATTRS = () => ({
  damage: 0,
  defense: 0,
  engineering: 0,
  dodge: 0,
  crit: 0,
  luck: 0,
});

export async function execute(
  input: UnequipItemInput,
): Promise<UnequipItemResult> {
  if (!Types.ObjectId.isValid(input.itemId)) {
    return { status: "invalid-item-id" };
  }

  await connectDatabase();

  const player = await findPlayerAccessAndScrap(input.wallet);
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const item = await findItemForUnequip(input.itemId, input.wallet);

  if (!item) return { status: "item-not-found" };

  const slot: ItemType = item.type;
  const slotEntry = player.items?.[slot];
  if (
    !item.equipped &&
    (!slotEntry ||
      !slotEntry.item_equipped ||
      slotEntry.item_number !== item.item_number)
  ) {
    return { status: "not-equipped" };
  }

  await updatePlayerSlot(input.wallet, slot, {
    item_number: null,
    item_id: null,
    item_equipped: false,
    attributes: ZERO_ATTRS(),
  });

  await setItemEquipped(input.itemId, false);

  return { status: "ok", item_number: item.item_number, slot };
}
