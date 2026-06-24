/**
 * Only place that touches the relics collection.
 */
import { connectDatabase } from "../../config/database";
import { RelicModel, type RelicDoc } from "./model.server";

export async function upsertRelicCredit(input: {
  wallet: string;
  username: string;
  relicType: string;
  amount: number;
}): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet: input.wallet, type: input.relicType },
    {
      $setOnInsert: {
        wallet: input.wallet,
        username: input.username,
        version: 1,
      },
      $inc: { amount: input.amount },
    },
    { upsert: true },
  );
}

export async function debitRelicForForge(input: {
  wallet: string;
  relicType: string;
  amount: number;
}): Promise<{
  amount: number;
  market: { listed: boolean; amount: number };
} | null> {
  await connectDatabase();
  return RelicModel.findOneAndUpdate(
    {
      wallet: input.wallet,
      type: input.relicType,
      amount: { $gte: input.amount },
    },
    { $inc: { amount: -input.amount, version: 1 } },
    { new: true },
  ).lean<{ amount: number; market: { listed: boolean; amount: number } }>();
}

export async function findRelicBalance(
  wallet: string,
  relicType: string,
): Promise<{ amount: number } | null> {
  await connectDatabase();
  return RelicModel.findOne({ wallet, type: relicType })
    .select({ amount: 1 })
    .lean<{ amount: number }>();
}

export async function snapRelicMarketAmount(
  wallet: string,
  relicType: string,
  amount: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type: relicType },
    { $set: { "market.amount": amount } },
  );
}

export async function findRelicStack(
  wallet: string,
  type: string,
): Promise<{
  amount: number;
  market: { listed: boolean; price: number; amount: number };
} | null> {
  await connectDatabase();
  return RelicModel.findOne({ wallet, type }).lean<{
    amount: number;
    market: { listed: boolean; price: number; amount: number };
  }>();
}

export async function updateRelicStack(
  wallet: string,
  type: string,
  update: Record<string, unknown>,
): Promise<{ amount: number; market: { amount: number } } | null> {
  await connectDatabase();
  return RelicModel.findOneAndUpdate({ wallet, type }, update, {
    new: true,
  }).lean<{ amount: number; market: { amount: number } }>();
}

export async function upsertRelicBuyerStack(
  wallet: string,
  type: string,
  qty: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type },
    {
      $setOnInsert: {
        wallet,
        username: wallet,
        type,
        market: {
          listed: false,
          amount: 0,
          price: 0,
          seller: null,
          created: 0,
          sold: 0,
        },
      },
      $inc: { amount: qty, version: 1 },
    },
    { upsert: true },
  );
}

export async function debitRelicStack(
  wallet: string,
  type: string,
  qty: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne({ wallet, type }, { $inc: { amount: -qty, version: 1 } });
}

export async function restoreRelicStack(
  wallet: string,
  type: string,
  qty: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type },
    { $inc: { amount: qty, "market.amount": qty, version: 1 } },
  );
}

export async function clearRelicListing(
  wallet: string,
  type: string,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type },
    {
      $set: {
        "market.listed": false,
        "market.amount": 0,
        "market.price": 0,
        "market.seller": null,
        "market.created": 0,
      },
    },
  );
}

export async function setRelicListing(
  wallet: string,
  type: string,
  unitPrice: number,
  targetAmount: number,
  now: number,
): Promise<void> {
  await connectDatabase();
  await RelicModel.updateOne(
    { wallet, type },
    {
      $set: {
        "market.listed": true,
        "market.amount": targetAmount,
        "market.price": unitPrice,
        "market.seller": wallet,
        "market.created": now,
      },
      $inc: { version: 1 },
    },
  );
}

export async function delistRelicStack(
  wallet: string,
  type: string,
): Promise<{ listed: boolean } | null> {
  await connectDatabase();
  return RelicModel.findOneAndUpdate(
    { wallet, type, "market.listed": true },
    {
      $set: {
        "market.listed": false,
        "market.amount": 0,
        "market.price": 0,
        "market.seller": null,
        "market.created": 0,
      },
      $inc: { version: 1 },
    },
    { new: true },
  ).lean<RelicDoc>();
}
