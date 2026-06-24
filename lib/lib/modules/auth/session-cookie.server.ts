/**
 * httpOnly session cookie helpers — server-only.
 *
 * The session JWT lives in a Secure / HttpOnly / SameSite=Lax cookie named
 * `mareth_session`. The browser cannot read it directly; client code calls
 * the `me()` server function to learn whether a session exists.
 */
import {
  setCookie,
  getCookie,
  deleteCookie,
} from "@tanstack/react-start/server";
import {
  issueSession,
  verifySession,
  SESSION_MAX_AGE,
  type SessionClaims,
} from "./session-token.server";

export const SESSION_COOKIE_NAME = "mareth_session";

export async function writeSessionCookie(payload: {
  wallet: string;
  username?: string;
}): Promise<string> {
  const token = await issueSession(payload);
  setCookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return token;
}

export function clearSessionCookie(): void {
  deleteCookie(SESSION_COOKIE_NAME, { path: "/" });
}

export async function readSessionCookie(): Promise<SessionClaims | null> {
  const token = getCookie(SESSION_COOKIE_NAME);
  if (!token) return null;
  return verifySession(token);
}
