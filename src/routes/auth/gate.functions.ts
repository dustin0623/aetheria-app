/**
 * Pre-signature gate check.
 *
 * Called when the user clicks "Play" — runs the on-chain token-balance check
 * against TOKEN_CONTRACT_ADDRESS / TOKEN_MINIMUM without requiring a wallet
 * signature. Also reports whether a player document already exists for this
 * wallet so the client knows if it needs to prompt for a username after the
 * subsequent sign-in signature.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { checkGateToken } from "@lib/modules/auth/gate-check-rpc.server";
import { findPlayerByWallet } from "@lib/modules/players/repository.server";

const Input = z.object({
  wallet: z.string().min(32).max(44),
});

export interface GateCheckResult {
  passed: boolean;
  uiAmount: number;
  minimum: number;
  enforced: boolean;
  hasAccount: boolean;
}

export const checkWalletGate = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }): Promise<GateCheckResult> => {
    const gate = await checkGateToken(data.wallet);
    let hasAccount = false;
    if (gate.passed) {
      const player = await findPlayerByWallet(data.wallet);
      hasAccount = !!player;
    }
    return { ...gate, hasAccount };
  });
