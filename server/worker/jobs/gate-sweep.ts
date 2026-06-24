/**
 * Every 10 minutes, re-check recently active players' gate-token balance.
 * Flips accessRevoked on/off as needed.
 */
import { execute as listActiveWallets } from "../../../lib/events/list-active-wallets/action.server";
import { execute as checkGate } from "../../../lib/events/check-gate/action.server";
import { clearGateCache } from "../../../lib/shared/auth/gate-check.server";
import { execute as revoke } from "../../../lib/events/revoke-access/action.server";
import { execute as restore } from "../../../lib/events/restore-access/action.server";

const SWEEP_WINDOW_MS = 7 * 24 * 60 * 60 * 1000; // active in last 7 days

export async function runGateSweep(): Promise<{ checked: number; revoked: number; restored: number }> {
  const wallets = await listActiveWallets({ sinceMs: Date.now() - SWEEP_WINDOW_MS, limit: 1000 });
  let revoked = 0;
  let restored = 0;
  for (const w of wallets) {
    clearGateCache(w);
    const gate = await checkGate(w);
    if (gate.passed) {
      await restore(w);
      restored++;
    } else {
      await revoke(w);
      revoked++;
    }
  }
  return { checked: wallets.length, revoked, restored };
}
