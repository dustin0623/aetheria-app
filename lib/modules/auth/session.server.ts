/**
 * JWT session issuance and verification.
 * Server-only — never import in browser code.
 */
import jwt from "jsonwebtoken";
import { config } from "../../config/config";

export interface SessionClaims {
  wallet: string;
  username: string;
  iat?: number;
  exp?: number;
}

export function issueSession(payload: {
  wallet: string;
  username: string;
}): string {
  return jwt.sign(payload, config.sessionSecret, {
    algorithm: "HS256",
    expiresIn: config.sessionMaxAgeSeconds,
  });
}

export function verifySession(token: string): SessionClaims | null {
  try {
    return jwt.verify(token, config.sessionSecret, {
      algorithms: ["HS256"],
    }) as SessionClaims;
  } catch {
    return null;
  }
}
