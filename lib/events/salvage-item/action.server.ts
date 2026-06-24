/**
 * Event: salvage-item (Phase 8)
 *
 * Burns an owned item for BIOLUMEN. Value = `salvageValue(attributes)`.
 *
 *   1. Atomic claim: `findOneAndUpdate` on item with `{ owner, equipped:false,
 *      salvaged:false, 'market.listed':false }` → flip to
 *      `{ salvaged:true, owner:null }`. Returns null → caller doesn't own
 *      it / equipped / listed / already gone.
 *   2. Credit BIOLUMEN to `players.biolumen` via `$inc`.
 *   3. Write a `salvage-log` audit row.
 *
 * BIOLUMEN is DB-only (no on-chain mint) — matches the Phase 2 model.
 */
import { Types } from "mongoose";
import { connectDatabase } from "../../config/database";
import { salvageValue } from "../../modules/nft/crate-loot";
import { findItemForSalvage } from "../../modules/items/repository.server";
import { insertSalvageLog } from "../../modules/salvage-log/repository.server";
import {
  creditSalvageValue,
  findPlayerAccessAndScrap,
} from "../../modules/players/repository.server";

export interface SalvageItemInput {
  requestId: string;
  wallet: string;
  itemId: string;
}

export type SalvageItemResult =
  | {
      status: "ok";
      item_number: number;
      biolumenAwarded: number;
      newBiolumen: number;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-item-id" }
  | { status: "item-not-salvageable" };

export async function execute(
  input: SalvageItemInput,
): Promise<SalvageItemResult> {
  if (!Types.ObjectId.isValid(input.itemId)) {
    return { status: "invalid-item-id" };
  }

  await connectDatabase();

  const player = await findPlayerAccessAndScrap(input.wallet);
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const salvaged = await findItemForSalvage(input.itemId, input.wallet);

  if (!salvaged) return { status: "item-not-salvageable" };

  const value = salvageValue(salvaged.attributes);

  const credited = await creditSalvageValue(input.wallet, value);

  await insertSalvageLog({
    requestId: input.requestId,
    wallet: input.wallet,
    item_number: salvaged.item_number,
    rarity: salvaged.rarity,
    type: salvaged.type,
    value,
  });

  return {
    status: "ok",
    item_number: salvaged.item_number,
    biolumenAwarded: value,
    newBiolumen: credited?.scrap ?? 0,
  };
}
