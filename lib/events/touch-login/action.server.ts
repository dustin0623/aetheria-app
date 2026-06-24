/**
 * Event: touch-login
 *
 * Records the current timestamp as the player's last-seen time.
 * Thin wrapper so callers (Express server, Next.js routes) never import
 * a repository directly.
 */
import { touchLogin } from "../../modules/players/repository.server";

export async function execute(wallet: string): Promise<void> {
  await touchLogin(wallet);
}
