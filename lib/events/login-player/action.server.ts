/**
 * Event: login-player
 *
 * 1. Verify SIWS signature against the wallet pubkey.
 * 2. Check token gate (>= 1000 of TOKEN_CONTRACT_ADDRESS).
 * 3. If player exists → issue JWT session + return profile.
 * 4. If no player → respond USERNAME_REQUIRED (client prompts for username).
 */
import {
  buildChallengeMessage,
  verifySolanaSignature,
  type SiwsChallenge,
} from "../../modules/auth/signature";
import { checkGateToken } from "../../modules/auth/gate-check.server";
import { issueSession } from "../../modules/auth/session.server";
import {
  findPlayerByWallet,
  setAccessRevoked,
} from "../../modules/players/repository.server";
import type { PublicPlayerProfile } from "../../modules/players/types";

export interface LoginInput {
  challenge: SiwsChallenge;
  signatureBase58: string;
}

export type LoginResult =
  | { status: "ok"; token: string; profile: PublicPlayerProfile }
  | { status: "username-required"; wallet: string }
  | {
      status: "gate-insufficient";
      uiAmount: number;
      minimum: number;
    }
  | { status: "invalid-signature" }
  | { status: "challenge-expired" };

export async function execute(input: LoginInput): Promise<LoginResult> {
  const { challenge, signatureBase58 } = input;
  const now = Date.now();

  if (challenge.expiresAt < now || challenge.issuedAt > now + 60_000) {
    return { status: "challenge-expired" };
  }

  const message = buildChallengeMessage(challenge);
  const ok = verifySolanaSignature({
    message,
    signatureBase58,
    walletBase58: challenge.wallet,
  });
  if (!ok) return { status: "invalid-signature" };

  const gate = await checkGateToken(challenge.wallet);
  if (!gate.passed) {
    // If the player exists but fell below the gate, flip the flag.
    const existing = await findPlayerByWallet(challenge.wallet);
    if (existing && !existing.accessRevoked) {
      await setAccessRevoked(challenge.wallet, true);
    }
    return {
      status: "gate-insufficient",
      uiAmount: gate.uiAmount,
      minimum: gate.minimum,
    };
  }

  const player = await findPlayerByWallet(challenge.wallet);
  if (!player) {
    return { status: "username-required", wallet: challenge.wallet };
  }

  // Restore access if previously revoked.
  if (player.accessRevoked) {
    await setAccessRevoked(challenge.wallet, false);
    player.accessRevoked = false;
  }

  const token = issueSession({
    wallet: player.wallet,
    username: player.username,
  });
  return { status: "ok", token, profile: player };
}
