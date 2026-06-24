/**
 * Only place that touches the stake-log collection.
 */
import { connectDatabase } from "../../config/database";
import { StakeLogModel, type StakeAction } from "./models.server";

/**
 * Appends a stake/unstake/claim audit row. Unique on `(requestId, action)`,
 * so a dispatcher retry is swallowed as an idempotent no-op.
 */
export async function insertStakeLog(input: {
  requestId: string;
  wallet: string;
  action: StakeAction;
  amount: number;
  newStake: number;
  newScrap: number;
  availableAt?: number | null;
  time: Date;
}): Promise<void> {
  await connectDatabase();
  try {
    await StakeLogModel.create(input);
  } catch (err: unknown) {
    if ((err as { code?: number })?.code !== 11000) throw err;
  }
}
