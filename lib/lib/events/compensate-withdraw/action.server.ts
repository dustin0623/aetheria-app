/**
 * Event: compensate-withdraw
 * Refunds in-game balance after a failed treasury send.
 */
import { creditPearl } from "../../modules/players/repository.server";
import { markWithdrawalRefunded } from "../../modules/withdrawals/repository.server";

export interface CompensateInput {
  withdrawalId: string;
  wallet: string;
  amount: number;
}

export async function execute(input: CompensateInput): Promise<void> {
  await creditPearl(input.wallet, input.amount);
  await markWithdrawalRefunded(input.withdrawalId);
}
