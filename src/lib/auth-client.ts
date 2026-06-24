/**
 * Client-side auth helpers. These build the SIWS challenge in the browser and
 * talk to the server API routes under /api/auth/*.
 */
import type { SiwsChallenge } from "@/lib/siws";

export interface PublicProfile {
  wallet: string;
  username: string;
  scrap: number;
  biolumen: number;
  level: number;
  [key: string]: unknown;
}

export type LoginResult =
  | { status: "ok"; token?: string; profile: PublicProfile }
  | { status: "username-required"; wallet: string }
  | { status: "gate-insufficient"; uiAmount: number; minimum: number }
  | { status: "invalid-signature" }
  | { status: "challenge-expired" };

export type ClaimUsernameResult =
  | { status: "ok"; token?: string; profile: PublicProfile }
  | { status: "wallet-already-claimed"; profile: PublicProfile }
  | { status: "wallet-already-registered" }
  | { status: "username-invalid" }
  | { status: "username-taken" }
  | { status: "gate-insufficient"; uiAmount: number; minimum: number }
  | { status: "invalid-signature" }
  | { status: "challenge-expired" };

export interface GateResult {
  passed: boolean;
  uiAmount: number;
  minimum: number;
}

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Build a fresh sign-in challenge in the browser. */
export function issueChallenge(wallet: string): SiwsChallenge {
  const now = Date.now();
  const domain =
    typeof window !== "undefined" ? window.location.host : "mareth";
  return {
    domain,
    wallet,
    nonce: generateNonce(),
    issuedAt: now,
    expiresAt: now + 5 * 60_000,
  };
}

export async function checkWalletGate(wallet: string): Promise<GateResult> {
  const res = await fetch("/api/auth/gate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ wallet }),
  });
  if (!res.ok) {
    throw new Error(`Gate check failed (${res.status})`);
  }
  return (await res.json()) as GateResult;
}

export async function loginPlayer(input: {
  challenge: SiwsChallenge;
  signatureBase58: string;
}): Promise<LoginResult> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return (await res.json()) as LoginResult;
}

export async function claimUsername(input: {
  challenge: SiwsChallenge;
  signatureBase58: string;
  username: string;
}): Promise<ClaimUsernameResult> {
  const res = await fetch("/api/auth/claim-username", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return (await res.json()) as ClaimUsernameResult;
}
