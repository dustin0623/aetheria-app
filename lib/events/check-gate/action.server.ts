/**
 * Event: check-gate
 *
 * Checks whether a wallet holds the minimum gate-token balance required
 * to access the game. This is a thin wrapper around the shared
 * `checkGateToken` utility so that no route handler or component ever
 * imports a shared auth utility directly.
 *
 * This event is intentionally NOT dispatched through the idempotency
 * event-log (no DB write) because it is a read-only gate check.
 */
import {
  checkGateToken,
  type GateResult,
} from "../../shared/auth/gate-check.server";

export type { GateResult };

export async function execute(wallet: string): Promise<GateResult> {
  return checkGateToken(wallet);
}
