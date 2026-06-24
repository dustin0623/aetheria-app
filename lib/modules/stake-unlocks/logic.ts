/**
 * Phase 10 — Staking pure logic.
 *
 * In-game staking only (no on-chain escrow). Staked PEARL lives on the
 * player document as `hiveEngineStake`; unstakes create `stake-unlocks`
 * rows that mature after a 7-day cooldown and are then claimed back into
 * the player's `scrap` balance by `claim-rewards`.
 */

/** 7-day cooldown between `unstake` and `claim-rewards`. */
export const UNSTAKE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export function computeAvailableAt(now: number): number {
  return now + UNSTAKE_COOLDOWN_MS;
}

export interface PendingUnlock {
  amount: number;
  availableAt: number;
  claimed: boolean;
}

/** Sum of matured (non-claimed) unlocks at `now`. */
export function sumMatured(unlocks: PendingUnlock[], now: number): number {
  let total = 0;
  for (const u of unlocks) {
    if (!u.claimed && u.availableAt <= now) total += u.amount;
  }
  return total;
}

/** Earliest `availableAt` for any pending unlock, or null if none pending. */
export function nextMaturityAt(
  unlocks: PendingUnlock[],
  now: number,
): number | null {
  let next: number | null = null;
  for (const u of unlocks) {
    if (u.claimed) continue;
    if (u.availableAt <= now) continue;
    if (next == null || u.availableAt < next) next = u.availableAt;
  }
  return next;
}

/** Validate a stake/unstake amount is a positive integer. */
export function isValidAmount(amount: unknown): amount is number {
  return (
    typeof amount === "number" &&
    Number.isFinite(amount) &&
    amount > 0 &&
    Math.floor(amount) === amount
  );
}
