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
import {
  creditStake,
  debitStake,
  getPlayerBalances,
} from "../../modules/players/repository.server";
import {
  computeAvailableAt,
  isValidAmount,
} from "../../modules/staking/logic";
import { insertStakeLog } from "../../modules/staking/stake-log.repository.server";
import {
  findUnlockByRequestId,
  insertUnlock,
} from "../../modules/staking/stake-unlocks.repository.server";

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

  // If we've already processed this requestId, return its outcome instead of
  // double-debiting the player's stake on a dispatcher retry.
  const existing = await findUnlockByRequestId(input.requestId);
  if (existing) {
    const player = await getPlayerBalances(input.wallet);
    return {
      status: "ok",
      amount: existing.amount,
      newStake: player?.hiveEngineStake ?? 0,
      availableAt: existing.availableAt,
      cooldownMs: Math.max(0, existing.availableAt - Date.now()),
    };
  }

  const updated = await debitStake(input.wallet, input.amount);

  if (!updated) {
    const player = await getPlayerBalances(input.wallet);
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

  const inserted = await insertUnlock({
    requestId: input.requestId,
    wallet: input.wallet,
    amount: input.amount,
    createdAt: now,
    availableAt,
  });
  if (!inserted) {
    // Race-loss to a concurrent retry — refund the stake debit and read winner.
    await creditStake(input.wallet, input.amount);
    const winner = await findUnlockByRequestId(input.requestId);
    return {
      status: "ok",
      amount: winner?.amount ?? input.amount,
      newStake: updated.hiveEngineStake + input.amount,
      availableAt: winner?.availableAt ?? availableAt,
      cooldownMs: Math.max(0, (winner?.availableAt ?? availableAt) - now),
    };
  }

  await insertStakeLog({
    requestId: input.requestId,
    wallet: input.wallet,
    action: "unstake",
    amount: input.amount,
    newStake: updated.hiveEngineStake,
    newScrap: updated.scrap,
    availableAt,
    time: new Date(now),
  });

  return {
    status: "ok",
    amount: input.amount,
    newStake: updated.hiveEngineStake,
    availableAt,
    cooldownMs: availableAt - now,
  };
}
