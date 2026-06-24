/**
 * Event: withdraw
 * Debit in-game balance FIRST, then sign+send SPL/SOL transfer from treasury.
 * On send failure, refund via compensate-withdraw.
 */
import { PublicKey } from "@solana/web3.js";
import { config } from "../../config/config";
import {
  countRecentWithdrawals,
  createPendingWithdrawal,
  markWithdrawalFailed,
  markWithdrawalSent,
} from "../../modules/withdrawals/repository.server";
import {
  debitPearl,
  findPlayerByWallet,
} from "../../modules/players/repository.server";
import {
  sendPearlFromTreasury,
  sendSolFromTreasury,
} from "../../modules/treasury/repository.server";
import { execute as compensate } from "../compensate-withdraw/action.server";

export interface WithdrawInput {
  wallet: string;
  token: "PEARL" | "SOL";
  amount: number;
  destination: string;
  nonce: string;
}

export type WithdrawResult =
  | { status: "ok"; signature: string }
  | { status: "duplicate-nonce" }
  | { status: "invalid-destination" }
  | { status: "rate-limited" }
  | { status: "insufficient-balance" }
  | { status: "access-revoked" }
  | { status: "unknown-player" }
  | { status: "unsupported-token" }
  | { status: "send-failed"; error: string };

function isValidPubkey(s: string): boolean {
  try {
    new PublicKey(s);
    return true;
  } catch {
    return false;
  }
}

export async function execute(input: WithdrawInput): Promise<WithdrawResult> {
  if (input.token !== "PEARL" && input.token !== "SOL") {
    return { status: "unsupported-token" };
  }
  if (!isValidPubkey(input.destination)) {
    return { status: "invalid-destination" };
  }
  if (!(input.amount > 0)) {
    return { status: "insufficient-balance" };
  }

  const player = await findPlayerByWallet(input.wallet);
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const recent = await countRecentWithdrawals(input.wallet, 60 * 60 * 1000);
  if (recent >= config.withdrawalRatePerHour) {
    return { status: "rate-limited" };
  }

  const pending = await createPendingWithdrawal({
    wallet: input.wallet,
    token: input.token,
    amount: input.amount,
    destination: input.destination,
    nonce: input.nonce,
  });
  if (!pending) return { status: "duplicate-nonce" };
  const id = String((pending as unknown as { _id: unknown })._id);

  if (input.token === "PEARL") {
    const debited = await debitPearl(input.wallet, input.amount);
    if (!debited) {
      await markWithdrawalFailed(id, "insufficient-balance");
      return { status: "insufficient-balance" };
    }
  }
  // SOL withdrawal has no in-game ledger entry yet; this lands when
  // SOL deposit accounting is added.

  try {
    const signature =
      input.token === "PEARL"
        ? await sendPearlFromTreasury(input.destination, input.amount)
        : await sendSolFromTreasury(input.destination, input.amount);
    await markWithdrawalSent(id, signature);
    return { status: "ok", signature };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    await markWithdrawalFailed(id, msg);
    if (input.token === "PEARL") {
      await compensate({ withdrawalId: id, wallet: input.wallet, amount: input.amount });
    }
    return { status: "send-failed", error: msg };
  }
}
