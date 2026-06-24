/**
 * Username claim — POSTs to the standalone API server.
 * Re-verifies signature + token gate server-side, creates the player doc,
 * and sets the httpOnly session cookie.
 */
import type { Challenge } from "./-login.functions";
import type { PublicPlayerProfile } from "@lib/modules/players/types";

const API_BASE = import.meta.env.APP_API_URL ?? "http://localhost:8787";

export type ClaimUsernameResult =
  | { status: "ok"; profile: PublicPlayerProfile }
  | { status: "invalid-signature" }
  | { status: "challenge-expired" }
  | { status: "username-taken" }
  | { status: "wallet-already-claimed"; profile: PublicPlayerProfile }
  | { status: "gate-insufficient"; uiAmount: number; minimum: number };

export async function claimUsername(data: {
  challenge: Challenge;
  signatureBase58: string;
  username: string;
}): Promise<ClaimUsernameResult> {
  const res = await fetch(`${API_BASE}/api/auth/claim-username`, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`[auth] claim-username failed: ${res.status}`);
  return res.json() as Promise<ClaimUsernameResult>;
}
