/**
 * httpOnly session cookie helpers — Node.js http server.
 *
 * The session JWT lives in a Secure / HttpOnly / SameSite=Lax cookie named
 * `mareth_session`. The browser cannot read it directly; client code calls
 * the `me()` function to learn whether a session exists via GET /auth/me.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { issueSession, verifySession, type SessionClaims } from "./session.server";
import { config } from "../../config/config";

export const SESSION_COOKIE_NAME = "mareth_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export function writeSessionCookie(
  res: ServerResponse,
  payload: { wallet: string; username: string },
): string {
  const token = issueSession(payload);
  const secure = config.isProduction ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}${secure}`,
  );
  return token;
}

export function clearSessionCookie(res: ServerResponse): void {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
  );
}

export function readSessionCookie(req: IncomingMessage): SessionClaims | null {
  const header = req.headers.cookie ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k.trim() === SESSION_COOKIE_NAME) {
      const token = decodeURIComponent(rest.join("=").trim());
      return verifySession(token);
    }
  }
  return null;
}
