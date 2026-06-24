/**
 * Phase 12 — Leaderboard rewards worker job (every 15 min).
 *
 * Thin wrapper around `runLeaderboardCycle`. The cycle handles its own
 * idempotency (each invocation writes a fresh `leaderboard-cycles` row
 * with a UUID); the worker just logs the summary so PM2 / Workers tail
 * reflects each tick.
 */
import { runLeaderboardCycle } from "../../../lib/modules/leaderboard-cycles/cycle.server";

export async function runLbRewards(): Promise<void> {
  try {
    const res = await runLeaderboardCycle();
    console.log(
      `[worker] lb-rewards cycle=${res.cycleId} status=${res.status} revenue=${res.totalRevenue} payouts=${res.payoutCount}${res.note ? ` note="${res.note}"` : ""}`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[worker] lb-rewards failed: ${msg}`);
  }
}
