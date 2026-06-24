/**
 * Event: revoke-access — driven by gate-sweep when balance < 1000.
 */
import { setAccessRevoked } from "../../modules/players/repository.server";

export async function execute(wallet: string): Promise<void> {
  await setAccessRevoked(wallet, true);
}
