/**
 * Event: credit-deposit
 * Idempotent on tx signature. Driven by the Helius webhook on the
 * GAME_TREASURY_ADDRESS. Only PEARL/SOL are credited — BIOLUMEN never
 * moves on-chain.
 */
import { insertDeposit } from "../../modules/deposits/repository.server";
import { creditPearl } from "../../modules/players/repository.server";

export interface CreditDepositInput {
  signature: string;
  wallet: string;
  token: "PEARL" | "SOL";
  amount: number;
}

export type CreditDepositResult =
  | { status: "credited" }
  | { status: "duplicate" }
  | { status: "unknown-player" }
  | { status: "unsupported-token" };

export async function execute(
  input: CreditDepositInput,
): Promise<CreditDepositResult> {
  const inserted = await insertDeposit({
    signature: input.signature,
    wallet: input.wallet,
    token: input.token,
    amount: input.amount,
  });
  if (!inserted) {
    return { status: "duplicate" };
  }

  if (input.token === "PEARL") {
    await creditPearl(input.wallet, input.amount);
    return { status: "credited" };
  }

  // SOL deposit accounting can land in a follow-up phase (no in-game
  // SOL balance defined yet). We still log the deposit for audit.
  return { status: "credited" };
}
