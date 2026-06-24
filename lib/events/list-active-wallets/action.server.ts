/**
 * Event: list-active-wallets
 *
 * Returns the wallet addresses of players who have been active since
 * `sinceMs` (epoch milliseconds), up to `limit` results.
 *
 * Used by the gate-sweep worker so it never imports a repository directly.
 */
import { listRecentlyActiveWallets } from "../../modules/players/repository.server";

export interface ListActiveWalletsInput {
  sinceMs: number;
  limit?: number;
}

export async function execute(
  input: ListActiveWalletsInput,
): Promise<string[]> {
  return listRecentlyActiveWallets(input.sinceMs, input.limit ?? 500);
}
