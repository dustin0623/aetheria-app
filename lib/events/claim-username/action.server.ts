/**
 * Event: claim-username
 * First-login username claim. Re-verifies signature + gate (defence in depth).
 */
import {
  buildChallengeMessage,
  verifySolanaSignature,
  type SiwsChallenge,
} from "../../modules/auth/signature";
import { checkGateToken } from "../../modules/auth/gate-check.server";
import { issueSession } from "../../modules/auth/session.server";
import {
  createPlayer,
  findPlayerByUsername,
  findPlayerByWallet,
} from "../../modules/players/repository.server";
import type { PublicPlayerProfile } from "../../modules/players/types";

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

export interface ClaimUsernameInput {
  challenge: SiwsChallenge;
  signatureBase58: string;
  username: string;
}

export type ClaimUsernameResult =
  | { status: "ok"; token: string; profile: PublicPlayerProfile }
  | { status: "username-invalid" }
  | { status: "username-taken" }
  | { status: "wallet-already-registered" }
  | { status: "gate-insufficient"; uiAmount: number; minimum: number }
  | { status: "invalid-signature" }
  | { status: "challenge-expired" };

export async function execute(
  input: ClaimUsernameInput,
): Promise<ClaimUsernameResult> {
  const { challenge, signatureBase58, username } = input;

  if (!USERNAME_RE.test(username)) return { status: "username-invalid" };

  const now = Date.now();
  if (challenge.expiresAt < now || challenge.issuedAt > now + 60_000) {
    return { status: "challenge-expired" };
  }

  const message = buildChallengeMessage(challenge);
  if (
    !verifySolanaSignature({
      message,
      signatureBase58,
      walletBase58: challenge.wallet,
    })
  ) {
    return { status: "invalid-signature" };
  }

  const gate = await checkGateToken(challenge.wallet);
  if (!gate.passed) {
    return {
      status: "gate-insufficient",
      uiAmount: gate.uiAmount,
      minimum: gate.minimum,
    };
  }

  const usernameLower = username.toLowerCase();
  if (await findPlayerByUsername(usernameLower)) {
    return { status: "username-taken" };
  }
  if (await findPlayerByWallet(challenge.wallet)) {
    return { status: "wallet-already-registered" };
  }

  const profile = await createPlayer({ wallet: challenge.wallet, username });
  const token = issueSession({ wallet: profile.wallet, username: profile.username });
  return { status: "ok", token, profile };
}
