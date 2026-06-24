/**
 * Client-safe shapes for the Sign-in-with-Solana challenge.
 * (Server uses the canonical one in lib/modules/auth/signature.ts.)
 */
export interface SiwsChallenge {
  domain: string;
  wallet: string;
  nonce: string;
  issuedAt: number;
  expiresAt: number;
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
