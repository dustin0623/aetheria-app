/**
 * Logout — clears the httpOnly session cookie.
 */
import { createServerFn } from "@tanstack/react-start";
import { clearSessionCookie } from "@lib/modules/auth/session-cookie.server";

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  clearSessionCookie();
  return { ok: true } as const;
});
