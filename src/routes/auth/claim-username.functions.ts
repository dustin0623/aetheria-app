/**
 * Username claim — second-signature step for new wallets.
 *
 * Re-verifies the wallet signature + token gate (so a username can't be
 * claimed without proving ownership and access), creates the player doc in
 * MongoDB, then sets the httpOnly session cookie.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  buildChallengeMessage,
  verifySolanaSignature,
} from "@lib/modules/auth/signature";
import { checkGateToken } from "@lib/modules/auth/gate-check-rpc.server";
import { writeSessionCookie } from "@lib/modules/auth/session-cookie.server";
import {
  createPlayer,
  findPlayerByUsername,
  findPlayerByWallet,
} from "@lib/modules/players/repository.server";
import type { PublicPlayerProfile } from "@lib/modules/players/types";

const ClaimSchema = z.object({
  challenge: z.object({
    domain: z.string().min(1),
    wallet: z.string().min(32).max(44),
    nonce: z.string().min(8),
    issuedAt: z.number().int().positive(),
    expiresAt: z.number().int().positive(),
  }),
  signatureBase58: z.string().min(64),
  username: z.string().regex(/^[a-zA-Z0-9_]{3,20}$/),
});

export type ClaimUsernameResult =
  | { status: "ok"; profile: PublicPlayerProfile }
  | { status: "invalid-signature" }
  | { status: "challenge-expired" }
  | { status: "username-taken" }
  | { status: "wallet-already-claimed"; profile: PublicPlayerProfile }
  | { status: "gate-insufficient"; uiAmount: number; minimum: number };

export const claimUsername = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => ClaimSchema.parse(data))
  .handler(async ({ data }): Promise<ClaimUsernameResult> => {
    const { challenge, signatureBase58, username } = data;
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
      return { status: "gate-insufficient", uiAmount: gate.uiAmount, minimum: gate.minimum };
    }

    // A wallet that already has an account just logs in.
    const existing = await findPlayerByWallet(challenge.wallet);
    if (existing) {
      await writeSessionCookie({
        wallet: existing.wallet,
        username: existing.username,
      });
      return { status: "wallet-already-claimed", profile: existing };
    }

    const taken = await findPlayerByUsername(username.toLowerCase());
    if (taken) return { status: "username-taken" };

    const profile = await createPlayer({ wallet: challenge.wallet, username });
    await writeSessionCookie({
      wallet: profile.wallet,
      username: profile.username,
    });
    return { status: "ok", profile };
  });
