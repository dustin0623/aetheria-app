/**
 * Player onboarding thin wrappers. Mirrors
 * `services/smart-contract/lib/registration.js`.
 */
import { dispatch } from "../../../lib/events/dispatch";

export function loginPlayer(requestId: string, payload: unknown) {
  return dispatch({ event: "login-player", requestId, payload });
}

export function claimUsername(requestId: string, payload: unknown) {
  return dispatch({ event: "claim-username", requestId, payload });
}