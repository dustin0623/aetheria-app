/**
 * `/game` layout — server-side auth guard.
 *
 * Reads the session cookie, verifies the token, and looks up the player.
 * Unauthenticated visitors are redirected to /login before any game content
 * is rendered.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { verifySession } from "@lib/modules/auth/session.server";
import { findPlayerByWallet } from "@lib/modules/players/repository.server";

export default async function GameLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get("mareth_session")?.value;

  if (!token) {
    redirect("/login");
  }

  const claims = verifySession(token);
  if (!claims) {
    redirect("/login");
  }

  const profile = await findPlayerByWallet(claims.wallet);
  if (!profile) {
    redirect("/login");
  }

  return <>{children}</>;
}
