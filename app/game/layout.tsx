/**
 * `/game` layout — server-side auth guard.
 *
 * Reads the session cookie, verifies the token, and looks up the player.
 * Unauthenticated visitors are redirected to /login before any game content
 * is rendered.
 *
 * Delegates to the get-player-session event so this component never imports
 * a repository or auth utility directly.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { execute as getPlayerSession } from "@lib/events/get-player-session/action.server";

export default async function GameLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get("mareth_session")?.value;

  const result = await getPlayerSession(token);

  if (result.status !== "ok") {
    redirect("/login");
  }

  return <>{children}</>;
}
