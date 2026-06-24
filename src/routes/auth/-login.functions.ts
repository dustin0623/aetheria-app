/**
 * Login client functions — call the standalone Node.js API server.
 *
 * Flow:
 *   1. `issueChallenge` — mint a server nonce + 5-minute expiry (local, no network needed).
 *   2. Client wallet signs the challenge message.
 *   3. `loginPlayer` — POST to API /auth/login, which verifies the ed25519
 *      signature, checks the on-chain token gate, and sets an httpOnly cookie.
 */
import { z } from "zod";
import type { PublicPlayerProfile } from "@lib/modules/players/types";
import { buildChallengeMessage, generateNonce } from "@lib/modules/auth/signature";

const API_BASE = import.meta.env.APP_API_URL ?? "http://localhost:8787";

const ChallengeSchema = z.object({
  domain: z.string().min(1),
  wallet: z.string().min(32).max(44),
  nonce: z.string().min(8),
  issuedAt: z.number().int().positive(),
  expiresAt: z.number().int().positive(),
});

export type Challenge = z.infer<typeof ChallengeSchema>;

export type LoginResult =
  | { status: "ok"; profile: PublicPlayerProfile }
  | { status: "username-required"; wallet: string }
  | { status: "gate-insufficient"; uiAmount: number; minimum: number }
  | { status: "invalid-signature" }
  | { status: "challenge-expired" };

/** Mint a challenge client-side — no round-trip needed, nonce is random. */
export function issueChallenge(wallet: string): Challenge {
  const issuedAt = Date.now();
  return {
    domain: window.location.hostname,
    wallet,
    nonce: generateNonce(),
    issuedAt,
    expiresAt: issuedAt + 5 * 60_000,
  };
}

/** Send signed challenge to the API and receive a session cookie. */
export async function loginPlayer(data: {
  challenge: Challenge;
  signatureBase58: string;
}): Promise<LoginResult> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`[auth] login failed: ${res.status}`);
  return res.json() as Promise<LoginResult>;
}

export { buildChallengeMessage };
