/**
 * Event: use-consumable (Phase 11)
 *
 * Decrements one stacked consumable and applies its side effect. The
 * effect table lives in `lib/modules/marketplace/consumables.ts` —
 * adding a new consumable means adding one table entry, no event-handler
 * changes. `battle_buff` is the only entry that drops into a custom
 * branch (resets every boss cooldown via a `boss_data.$[]` write).
 */
import { connectDatabase } from "../../config/database";
import {
  CONSUMABLES,
  consumableStorageType,
  isConsumableKey,
  type ConsumableKey,
} from "../../modules/marketplace/consumables";
import { burnOneConsumable } from "../../modules/marketplace/consumables.repository.server";
import {
  applyConsumableEffect,
  findPlayerAccessAndScrap,
} from "../../modules/players/repository.server";

export interface UseConsumableInput {
  requestId: string;
  wallet: string;
  key: string;
}

export type UseConsumableResult =
  | { status: "ok"; key: ConsumableKey; remaining: number }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-key" }
  | { status: "none-held" };

export async function execute(
  rawInput: unknown,
): Promise<UseConsumableResult> {
  const input = rawInput as UseConsumableInput;
  if (!isConsumableKey(input.key)) return { status: "invalid-key" };

  await connectDatabase();

  const player = await findPlayerAccessAndScrap(input.wallet);
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const storageType = consumableStorageType(input.key);

  // Atomic burn: only proceeds if the player has ≥ 1 held.
  const burnt = await burnOneConsumable(input.wallet, storageType);
  if (!burnt) return { status: "none-held" };

  const effect = CONSUMABLES[input.key];
  const now = Date.now();

  await applyConsumableEffect(
    input.wallet,
    {
      resetBossCooldowns: effect.custom === "reset-boss-cooldowns",
      inc: effect.inc ? { [effect.inc.field]: effect.inc.delta } : undefined,
      pushTime: effect.pushTime,
    },
    now,
  );

  return { status: "ok", key: input.key, remaining: burnt.amount };
}
