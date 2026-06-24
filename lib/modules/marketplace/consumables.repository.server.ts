/**
 * Only place that touches the consumables collection.
 */
import { connectDatabase } from "../../config/database";
import { ConsumableModel, type ConsumableDoc } from "./models.server";

export async function findConsumableStack(
  wallet: string,
  type: string,
): Promise<{
  amount: number;
  market: { listed: boolean; price: number; amount: number };
} | null> {
  await connectDatabase();
  return ConsumableModel.findOne({ wallet, type }).lean<{
    amount: number;
    market: { listed: boolean; price: number; amount: number };
  }>();
}

export async function updateConsumableStack(
  wallet: string,
  type: string,
  update: Record<string, unknown>,
): Promise<{ amount: number; market: { amount: number } } | null> {
  await connectDatabase();
  return ConsumableModel.findOneAndUpdate({ wallet, type }, update, {
    new: true,
  }).lean<{ amount: number; market: { amount: number } }>();
}

export async function upsertConsumableBuyerStack(
  wallet: string,
  type: string,
  qty: number,
): Promise<void> {
  await connectDatabase();
  await ConsumableModel.updateOne(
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

export async function debitConsumableStack(
  wallet: string,
  type: string,
  qty: number,
): Promise<void> {
  await connectDatabase();
  await ConsumableModel.updateOne(
    { wallet, type },
    { $inc: { amount: -qty, version: 1 } },
  );
}

export async function restoreConsumableStack(
  wallet: string,
  type: string,
  qty: number,
): Promise<void> {
  await connectDatabase();
  await ConsumableModel.updateOne(
    { wallet, type },
    { $inc: { amount: qty, "market.amount": qty, version: 1 } },
  );
}

export async function clearConsumableListing(
  wallet: string,
  type: string,
): Promise<void> {
  await connectDatabase();
  await ConsumableModel.updateOne(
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

export async function setConsumableListing(
  wallet: string,
  type: string,
  unitPrice: number,
  targetAmount: number,
  now: number,
): Promise<void> {
  await connectDatabase();
  await ConsumableModel.updateOne(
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

export async function delistConsumableStack(
  wallet: string,
  type: string,
): Promise<ConsumableDoc | null> {
  await connectDatabase();
  return ConsumableModel.findOneAndUpdate(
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
  ).lean<ConsumableDoc>();
}

/** Atomic burn of one consumable. Returns null when none held. */
export async function burnOneConsumable(
  wallet: string,
  storageType: string,
): Promise<{ amount: number } | null> {
  await connectDatabase();
  return ConsumableModel.findOneAndUpdate(
    { wallet, type: storageType, amount: { $gte: 1 } },
    { $inc: { amount: -1, version: 1 } },
    { new: true },
  ).lean<{ amount: number }>();
}
