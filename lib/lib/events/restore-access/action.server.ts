/**
 * Event: restore-access — driven by gate-sweep when balance recovers.
 */
import { setAccessRevoked } from "../../modules/players/repository.server";

export async function execute(wallet: string): Promise<void> {
  await setAccessRevoked(wallet, false);
}
