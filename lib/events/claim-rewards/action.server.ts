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
import {
  creditScrapReturning,
  getPlayerBalances,
} from "../../modules/players/repository.server";
import { insertStakeLog } from "../../modules/staking/stake-log.repository.server";
import {
  claimUnlock,
  findMaturedUnlocks,
  findNextUnlockAt,
} from "../../modules/staking/stake-unlocks.repository.server";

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

  const player = await getPlayerBalances(input.wallet);
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const now = Date.now();
  const candidates = await findMaturedUnlocks(input.wallet, now);

  let claimedAmount = 0;
  let unlocksClaimed = 0;
  for (const row of candidates) {
    const won = await claimUnlock(row.id, now);
    if (won) {
      claimedAmount += row.amount;
      unlocksClaimed += 1;
    }
  }

  if (claimedAmount === 0) {
    return {
      status: "nothing-to-claim",
      nextAvailableAt: await findNextUnlockAt(input.wallet, now),
    };
  }

  const credited = await creditScrapReturning(input.wallet, claimedAmount);

  const nextAvailableAt = await findNextUnlockAt(input.wallet, now);

  await insertStakeLog({
    requestId: input.requestId,
    wallet: input.wallet,
    action: "claim",
    amount: claimedAmount,
    newStake: credited?.hiveEngineStake ?? 0,
    newScrap: credited?.scrap ?? claimedAmount,
    availableAt: null,
    time: new Date(now),
  });

  return {
    status: "ok",
    claimedAmount,
    unlocksClaimed,
    newScrap: credited?.scrap ?? claimedAmount,
    nextAvailableAt,
  };
}
