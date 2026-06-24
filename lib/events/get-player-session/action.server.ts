/**
 * Event: get-player-session
 *
 * Verifies a session token and resolves the corresponding player profile.
 * Used by the /game layout, the /api/auth/me route, and the Express API server
 * so none of those callers need to import a repository directly.
 *
 * Returns null when:
 *   - the token is absent / malformed
 *   - the player no longer exists in the DB
 */
import { verifySession } from "../../shared/auth/session.server";
import { findPlayerByWallet } from "../../modules/players/repository.server";
import type { PublicPlayerProfile } from "../../modules/players/types";

export type GetPlayerSessionResult =
  | { status: "ok"; profile: PublicPlayerProfile }
  | { status: "no-token" }
  | { status: "invalid-token" }
  | { status: "player-not-found" };

export async function execute(
  token: string | undefined,
): Promise<GetPlayerSessionResult> {
  if (!token) return { status: "no-token" };

  const claims = verifySession(token);
  if (!claims) return { status: "invalid-token" };

  const profile = await findPlayerByWallet(claims.wallet);
  if (!profile) return { status: "player-not-found" };

  return { status: "ok", profile };
}
