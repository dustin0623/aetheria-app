/**
 * Quest thin wrappers. Mirrors `services/smart-contract/lib/quests.js`.
 */
import { dispatch } from "../../../lib/events/dispatch";

export function startQuest(requestId: string, wallet: string, payload: unknown) {
  return dispatch({ event: "start-quest", requestId, wallet, payload });
}

export function collectQuest(
  requestId: string,
  wallet: string,
  payload: unknown,
) {
  return dispatch({ event: "collect-quest", requestId, wallet, payload });
}