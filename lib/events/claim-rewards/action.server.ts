/**
 * Event: claim-rewards (Phase 10)
 *
 * Sweeps every matured `stake-unlocks` row for the wallet, credits the
 * total back to `players.scrap`, and marks the unlocks claimed. There
 * are no token rewards in Phase 10 — the "reward" is the matured stake
 * itself becoming spendable again.
 *
 *   1. Read all `{ claimed:false, availableAt <= now }` rows.
 *   2. Atomically flip each one to claimed; only rows we successfully
 *      claim contribute to the credit total — this prevents a concurrent
 *      claim from double-spending an unlock.
 *   3. `$inc players.scrap` by the won total in a single update.
 */
import { connectDatabase } from "../../config/database";
import { PlayerModel } from "../../modules/players/model.server";
import {
  StakeLogModel,
  StakeUnlockModel,
} from "../../modules/staking/models.server";

export interface ClaimRewardsInput {
  requestId: string;
  wallet: string;
}

export type ClaimRewardsResult =
  | {
      status: "ok";
      claimedAmount: number;
      unlocksClaimed: number;
      newScrap: number;
      nextAvailableAt: number | null;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "nothing-to-claim"; nextAvailableAt: number | null };

export async function execute(rawInput: unknown): Promise<ClaimRewardsResult> {
  const input = rawInput as ClaimRewardsInput;
  await connectDatabase();

  const player = await PlayerModel.findOne({ wallet: input.wallet })
    .select({ accessRevoked: 1 })
    .lean<{ accessRevoked: boolean }>();
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const now = Date.now();
  const candidates = await StakeUnlockModel.find({
    wallet: input.wallet,
    claimed: false,
    availableAt: { $lte: now },
  })
    .select({ _id: 1, amount: 1 })
    .lean<{ _id: unknown; amount: number }[]>();

  let claimedAmount = 0;
  let unlocksClaimed = 0;
  for (const row of candidates) {
    const winner = await StakeUnlockModel.findOneAndUpdate(
      { _id: row._id, claimed: false },
      { $set: { claimed: true, claimedAt: now } },
      { new: true },
    ).lean();
    if (winner) {
      claimedAmount += row.amount;
      unlocksClaimed += 1;
    }
  }

  if (claimedAmount === 0) {
    const nextRow = await StakeUnlockModel.findOne({
      wallet: input.wallet,
      claimed: false,
      availableAt: { $gt: now },
    })
      .sort({ availableAt: 1 })
      .select({ availableAt: 1 })
      .lean<{ availableAt: number }>();
    return {
      status: "nothing-to-claim",
      nextAvailableAt: nextRow?.availableAt ?? null,
    };
  }

  const credited = await PlayerModel.findOneAndUpdate(
    { wallet: input.wallet },
    { $inc: { scrap: claimedAmount, version: 1 } },
    { new: true },
  ).lean<{ scrap: number; hiveEngineStake: number }>();

  const nextRow = await StakeUnlockModel.findOne({
    wallet: input.wallet,
    claimed: false,
    availableAt: { $gt: now },
  })
    .sort({ availableAt: 1 })
    .select({ availableAt: 1 })
    .lean<{ availableAt: number }>();

  await StakeLogModel.create({
    requestId: input.requestId,
    wallet: input.wallet,
    action: "claim",
    amount: claimedAmount,
    newStake: credited?.hiveEngineStake ?? 0,
    newScrap: credited?.scrap ?? claimedAmount,
    availableAt: null,
    time: new Date(now),
  }).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });

  return {
    status: "ok",
    claimedAmount,
    unlocksClaimed,
    newScrap: credited?.scrap ?? claimedAmount,
    nextAvailableAt: nextRow?.availableAt ?? null,
  };
}
