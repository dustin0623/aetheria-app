/**
 * Event: unstake (Phase 10)
 *
 * Removes amount from `hiveEngineStake` and parks it on a `stake-unlocks`
 * row that matures after the 7-day cooldown. `claim-rewards` is what
 * actually credits `scrap`.
 *
 *   1. Validate amount.
 *   2. Atomic `$inc { hiveEngineStake: -amount }` guarded by `>= amount`.
 *   3. Insert pending unlock with `availableAt = now + 7d`. The unique
 *      index on `requestId` makes a dispatcher retry a no-op.
 */
import { connectDatabase } from "../../config/database";
import { PlayerModel } from "../../modules/players/model.server";
import {
  computeAvailableAt,
  isValidAmount,
} from "../../modules/staking/logic";
import {
  StakeLogModel,
  StakeUnlockModel,
} from "../../modules/staking/models.server";

export interface UnstakeInput {
  requestId: string;
  wallet: string;
  amount: number;
}

export type UnstakeResult =
  | {
      status: "ok";
      amount: number;
      newStake: number;
      availableAt: number;
      cooldownMs: number;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-amount" }
  | { status: "insufficient-stake"; required: number; have: number };

export async function execute(rawInput: unknown): Promise<UnstakeResult> {
  const input = rawInput as UnstakeInput;
  if (!isValidAmount(input.amount)) return { status: "invalid-amount" };

  await connectDatabase();

  // If we've already processed this requestId, return its outcome instead of
  // double-debiting the player's stake on a dispatcher retry.
  const existing = await StakeUnlockModel.findOne({
    requestId: input.requestId,
  }).lean();
  if (existing) {
    const player = await PlayerModel.findOne({ wallet: input.wallet })
      .select({ hiveEngineStake: 1 })
      .lean<{ hiveEngineStake: number }>();
    return {
      status: "ok",
      amount: existing.amount,
      newStake: player?.hiveEngineStake ?? 0,
      availableAt: existing.availableAt,
      cooldownMs: Math.max(0, existing.availableAt - Date.now()),
    };
  }

  const updated = await PlayerModel.findOneAndUpdate(
    {
      wallet: input.wallet,
      accessRevoked: false,
      hiveEngineStake: { $gte: input.amount },
    },
    {
      $inc: { hiveEngineStake: -input.amount, version: 1 },
    },
    { new: true },
  ).lean<{ hiveEngineStake: number; scrap: number }>();

  if (!updated) {
    const player = await PlayerModel.findOne({ wallet: input.wallet }).lean<{
      hiveEngineStake: number;
      accessRevoked: boolean;
    }>();
    if (!player) return { status: "unknown-player" };
    if (player.accessRevoked) return { status: "access-revoked" };
    return {
      status: "insufficient-stake",
      required: input.amount,
      have: player.hiveEngineStake ?? 0,
    };
  }

  const now = Date.now();
  const availableAt = computeAvailableAt(now);

  try {
    await StakeUnlockModel.create({
      requestId: input.requestId,
      wallet: input.wallet,
      amount: input.amount,
      createdAt: now,
      availableAt,
      claimed: false,
      claimedAt: null,
    });
  } catch (err: unknown) {
    // Race-loss to a concurrent retry — refund the stake debit and read winner.
    if ((err as { code?: number })?.code === 11000) {
      await PlayerModel.updateOne(
        { wallet: input.wallet },
        { $inc: { hiveEngineStake: input.amount, version: 1 } },
      );
      const winner = await StakeUnlockModel.findOne({
        requestId: input.requestId,
      }).lean<{ availableAt: number; amount: number }>();
      return {
        status: "ok",
        amount: winner?.amount ?? input.amount,
        newStake: updated.hiveEngineStake + input.amount,
        availableAt: winner?.availableAt ?? availableAt,
        cooldownMs: Math.max(0, (winner?.availableAt ?? availableAt) - now),
      };
    }
    throw err;
  }

  await StakeLogModel.create({
    requestId: input.requestId,
    wallet: input.wallet,
    action: "unstake",
    amount: input.amount,
    newStake: updated.hiveEngineStake,
    newScrap: updated.scrap,
    availableAt,
    time: new Date(now),
  }).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });

  return {
    status: "ok",
    amount: input.amount,
    newStake: updated.hiveEngineStake,
    availableAt,
    cooldownMs: availableAt - now,
  };
}
