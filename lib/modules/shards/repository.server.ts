/**
 * Only place that touches the shards collection.
 */
import { connectDatabase } from "../../config/database";
import { ShardModel } from "./model.server";

/**
 * Upserts a player's shard balance for a given type, incrementing by `amount`.
 * `type` is a fully-qualified key such as `"rare_shards"`.
 */
export async function incrementShards(
  wallet: string,
  type: string,
  amount: number,
): Promise<void> {
  await connectDatabase();
  await ShardModel.updateOne(
    { wallet, type },
    { $inc: { amount } },
    { upsert: true },
  );
}
