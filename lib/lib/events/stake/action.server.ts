/**
 * Event: stake (Phase 10)
 *
 * Locks in-game PEARL: atomic `$inc { scrap: -amount, hiveEngineStake: +amount }`
 * guarded by `scrap >= amount`. No on-chain interaction.
 *
 *   1. Validate amount is a positive integer.
 *   2. Atomic player update (balance guard); null result → insufficient balance.
 *   3. Append a `stake-log` row (unique on `(requestId, action)` for idempotency).
 */
import { connectDatabase } from "../../config/database";
import { PlayerModel } from "../../modules/players/model.server";
import { isValidAmount } from "../../modules/staking/logic";
import { StakeLogModel } from "../../modules/staking/models.server";

export interface StakeInput {
  requestId: string;
  wallet: string;
  amount: number;
}

export type StakeResult =
  | {
      status: "ok";
      amount: number;
      newScrap: number;
      newStake: number;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-amount" }
  | { status: "insufficient-balance"; required: number; have: number };

export async function execute(rawInput: unknown): Promise<StakeResult> {
  const input = rawInput as StakeInput;
  if (!isValidAmount(input.amount)) return { status: "invalid-amount" };

  await connectDatabase();

  const updated = await PlayerModel.findOneAndUpdate(
    {
      wallet: input.wallet,
      accessRevoked: false,
      scrap: { $gte: input.amount },
    },
    {
      $inc: {
        scrap: -input.amount,
        hiveEngineStake: input.amount,
        version: 1,
      },
    },
    { new: true },
  ).lean<{ scrap: number; hiveEngineStake: number }>();

  if (!updated) {
    const player = await PlayerModel.findOne({ wallet: input.wallet }).lean<{
      scrap: number;
      accessRevoked: boolean;
    }>();
    if (!player) return { status: "unknown-player" };
    if (player.accessRevoked) return { status: "access-revoked" };
    return {
      status: "insufficient-balance",
      required: input.amount,
      have: player.scrap ?? 0,
    };
  }

  await StakeLogModel.create({
    requestId: input.requestId,
    wallet: input.wallet,
    action: "stake",
    amount: input.amount,
    newStake: updated.hiveEngineStake,
    newScrap: updated.scrap,
    availableAt: null,
    time: new Date(),
  }).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err; // dispatcher retry — already logged
  });

  return {
    status: "ok",
    amount: input.amount,
    newScrap: updated.scrap,
    newStake: updated.hiveEngineStake,
  };
}
