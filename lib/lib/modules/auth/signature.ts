/**
 * Sign-in-with-Solana signature verification.
 *
 * The client signs a short challenge string with their wallet; we verify
 * the ed25519 signature against the wallet pubkey. No on-chain tx.
 */
import nacl from "tweetnacl";
import bs58 from "bs58";

export interface SiwsChallenge {
  domain: string;
  wallet: string;
  nonce: string;
  issuedAt: number; // ms epoch
  expiresAt: number; // ms epoch
}

export function buildChallengeMessage(c: SiwsChallenge): string {
  return [
    `${c.domain} wants you to sign in with your Solana account:`,
    c.wallet,
    "",
    "Sign this message to enter Mareth. No transaction will be sent.",
    "",
    `Nonce: ${c.nonce}`,
    `Issued At: ${new Date(c.issuedAt).toISOString()}`,
    `Expires At: ${new Date(c.expiresAt).toISOString()}`,
  ].join("\n");
}

export function verifySolanaSignature(params: {
  message: string;
  signatureBase58: string;
  walletBase58: string;
}): boolean {
  try {
    const msg = new TextEncoder().encode(params.message);
    const sig = bs58.decode(params.signatureBase58);
    const pub = bs58.decode(params.walletBase58);
    if (sig.length !== 64 || pub.length !== 32) return false;
    return nacl.sign.detached.verify(msg, sig, pub);
  } catch {
    return false;
  }
}

export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
