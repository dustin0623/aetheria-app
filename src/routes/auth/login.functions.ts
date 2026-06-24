/**
 * Login server functions — real Solana sign-in backed by MongoDB.
 *
 * Flow:
 *   1. `issueChallenge` — mint a server nonce + 5-minute expiry.
 *   2. Client wallet signs the challenge message.
 *   3. `loginPlayer` — verify the ed25519 signature, re-check the on-chain
 *      token gate, then:
 *        - if a player doc exists for this wallet → set httpOnly cookie and
 *          return { status: "ok", profile }
 *        - if no player doc → return { status: "username-required" } so the
 *          client can prompt for a handle and call `claimUsername`.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  buildChallengeMessage,
  generateNonce,
  verifySolanaSignature,
} from "@lib/modules/auth/signature";
import { checkGateToken } from "@lib/modules/auth/gate-check-rpc.server";
import { writeSessionCookie } from "@lib/modules/auth/session-cookie.server";
import {
  findPlayerByWallet,
  touchLogin,
} from "@lib/modules/players/repository.server";
import type { PublicPlayerProfile } from "@lib/modules/players/types";

const ChallengeSchema = z.object({
  domain: z.string().min(1),
  wallet: z.string().min(32).max(44),
  nonce: z.string().min(8),
  issuedAt: z.number().int().positive(),
  expiresAt: z.number().int().positive(),
});

const LoginInput = z.object({
  challenge: ChallengeSchema,
  signatureBase58: z.string().min(64),
});

export type LoginResult =
  | { status: "ok"; profile: PublicPlayerProfile }
  | { status: "username-required"; wallet: string }
  | { status: "gate-insufficient"; uiAmount: number; minimum: number }
  | { status: "invalid-signature" }
  | { status: "challenge-expired" };

export const issueChallenge = createServerFn({ method: "POST" })
  .inputValidator((data: { wallet: string; domain: string }) => data)
  .handler(async ({ data }) => {
    const issuedAt = Date.now();
    return {
      domain: data.domain,
      wallet: data.wallet,
      nonce: generateNonce(),
      issuedAt,
      expiresAt: issuedAt + 5 * 60_000,
    };
  });

export const loginPlayer = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => LoginInput.parse(data))
  .handler(async ({ data }): Promise<LoginResult> => {
    const { challenge, signatureBase58 } = data;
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

    await touchLogin(player.wallet);
    await writeSessionCookie({
      wallet: player.wallet,
      username: player.username,
    });
    return { status: "ok", profile: player };
  });
