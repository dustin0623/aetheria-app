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
import { ConsumableModel } from "../../modules/marketplace/models.server";
import { PlayerModel } from "../../modules/players/model.server";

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

  const player = await PlayerModel.findOne({ wallet: input.wallet })
    .select({ accessRevoked: 1 })
    .lean<{ accessRevoked: boolean }>();
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const storageType = consumableStorageType(input.key);

  // Atomic burn: only proceeds if the player has ≥ 1 held.
  const burnt = await ConsumableModel.findOneAndUpdate(
    {
      wallet: input.wallet,
      type: storageType,
      amount: { $gte: 1 },
    },
    { $inc: { amount: -1, version: 1 } },
    { new: true },
  ).lean<{ amount: number }>();
  if (!burnt) return { status: "none-held" };

  const effect = CONSUMABLES[input.key];
  const now = Date.now();

  if (effect.custom === "reset-boss-cooldowns") {
    await PlayerModel.updateOne(
      { wallet: input.wallet },
      {
        $set: { "boss_data.$[].lastBattle": now - 14_400_000 },
        $inc: { version: 1 },
      },
    );
  } else if (effect.inc) {
    const update: Record<string, unknown> = {
      $inc: { [effect.inc.field]: effect.inc.delta, version: 1 },
    };
    if (effect.pushTime) {
      update.$push = { [effect.pushTime]: now };
    }
    await PlayerModel.updateOne({ wallet: input.wallet }, update);
  }

  return { status: "ok", key: input.key, remaining: burnt.amount };
}
