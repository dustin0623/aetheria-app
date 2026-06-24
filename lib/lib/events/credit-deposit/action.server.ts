/**
 * Event: credit-deposit
 * Idempotent on tx signature. Driven by the Helius webhook on the
 * GAME_TREASURY_ADDRESS. Only PEARL/SOL are credited — BIOLUMEN never
 * moves on-chain.
 */
import { connectDatabase } from "../../config/database";
import { DepositModel } from "../../modules/deposits/model.server";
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
  await connectDatabase();
  try {
    await DepositModel.create({
      signature: input.signature,
      wallet: input.wallet,
      token: input.token,
      amount: input.amount,
      creditedAt: Date.now(),
    });
  } catch (err: unknown) {
    if ((err as { code?: number })?.code === 11000) {
      return { status: "duplicate" };
    }
    throw err;
  }

  if (input.token === "PEARL") {
    await creditPearl(input.wallet, input.amount);
    return { status: "credited" };
  }

  // SOL deposit accounting can land in a follow-up phase (no in-game
  // SOL balance defined yet). We still log the deposit for audit.
  return { status: "credited" };
}
