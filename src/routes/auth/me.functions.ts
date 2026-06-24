/**
 * `me` — return the current session's player profile (or null) by reading
 * the httpOnly session cookie. Used by the client AuthProvider to hydrate
 * and by the `/game` route guard.
 */
import { createServerFn } from "@tanstack/react-start";
import { readSessionCookie } from "@lib/modules/auth/session-cookie.server";
import { findPlayerByWallet } from "@lib/modules/players/repository.server";
import type { PublicPlayerProfile } from "@lib/modules/players/types";

export const me = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicPlayerProfile | null> => {
    const claims = await readSessionCookie();
    if (!claims) return null;
    return findPlayerByWallet(claims.wallet);
  },
);
