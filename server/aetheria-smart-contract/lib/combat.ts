/**
 * Combat thin wrappers. Mirrors `services/smart-contract/lib/combat.js`.
 */
import { dispatch } from "../../../lib/events/dispatch";

export function huntBoss(requestId: string, wallet: string, payload: unknown) {
  return dispatch({ event: "hunt-boss", requestId, wallet, payload });
}

export function raidPlayer(
  requestId: string,
  wallet: string,
  payload: unknown,
) {
  return dispatch({ event: "raid-player", requestId, wallet, payload });
}