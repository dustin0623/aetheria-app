/**
 * Reward + treasury thin wrappers. Mirrors
 * `services/smart-contract/lib/claims.js`.
 */
import { dispatch } from "../../../lib/events/dispatch";

export function claimRewards(
  requestId: string,
  wallet: string,
  payload: unknown,
) {
  return dispatch({ event: "claim-rewards", requestId, wallet, payload });
}

export function withdraw(requestId: string, wallet: string, payload: unknown) {
  return dispatch({ event: "withdraw", requestId, wallet, payload });
}

export function stake(requestId: string, wallet: string, payload: unknown) {
  return dispatch({ event: "stake", requestId, wallet, payload });
}

export function unstake(requestId: string, wallet: string, payload: unknown) {
  return dispatch({ event: "unstake", requestId, wallet, payload });
}