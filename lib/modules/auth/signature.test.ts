import { describe, it, expect } from "vitest";
import nacl from "tweetnacl";
import bs58 from "bs58";
import {
  buildChallengeMessage,
  generateNonce,
  verifySolanaSignature,
} from "./signature";

describe("auth/signature", () => {
  it("verifies a valid ed25519 signature", () => {
    const kp = nacl.sign.keyPair();
    const wallet = bs58.encode(kp.publicKey);
    const challenge = {
      domain: "mareth.test",
      wallet,
      nonce: generateNonce(),
      issuedAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    };
    const msg = buildChallengeMessage(challenge);
    const sig = nacl.sign.detached(new TextEncoder().encode(msg), kp.secretKey);
    const ok = verifySolanaSignature({
      message: msg,
      signatureBase58: bs58.encode(sig),
      walletBase58: wallet,
    });
    expect(ok).toBe(true);
  });

  it("rejects signature from a different keypair", () => {
    const a = nacl.sign.keyPair();
    const b = nacl.sign.keyPair();
    const msg = "hello";
    const sig = nacl.sign.detached(new TextEncoder().encode(msg), a.secretKey);
    expect(
      verifySolanaSignature({
        message: msg,
        signatureBase58: bs58.encode(sig),
        walletBase58: bs58.encode(b.publicKey),
      }),
    ).toBe(false);
  });

  it("generateNonce returns 32 hex chars", () => {
    expect(generateNonce()).toMatch(/^[0-9a-f]{32}$/);
  });
});
