/**
 * Event: forge-chest (Phase 11)
 *
 * Burns FORGE_RELIC_COST (100) relics of a given rarity to forge one
 * Sealed Chest of that rarity. Atomic relic debit guarded by
 * `amount >= 100`; serialised crate item_number via `crate-count`;
 * `nft-drops` audit row tagged `source: "forge"` so the analytics
 * pipeline can split forge vs purchase vs hunt-drop later.
 */
import { connectDatabase } from "../../config/database";
import { FORGE_RELIC_COST } from "../../modules/marketplace/consumables";
import {
  CrateCountModel,
  CrateModel,
  NftDropModel,
} from "../../modules/nft/models.server";
import { PlayerModel } from "../../modules/players/model.server";
import { RelicModel } from "../../modules/quests/models.server";
import type { CrateRarity } from "../../modules/nft/crate-loot";

const RARITIES: CrateRarity[] = [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
];

export interface ForgeChestInput {
  requestId: string;
  wallet: string;
  rarity: string;
}

export type ForgeChestResult =
  | {
      status: "ok";
      item_number: number;
      rarity: CrateRarity;
      relicsRemaining: number;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-rarity" }
  | { status: "insufficient-relics"; required: number; have: number };

export async function execute(rawInput: unknown): Promise<ForgeChestResult> {
  const input = rawInput as ForgeChestInput;
  if (!RARITIES.includes(input.rarity as CrateRarity)) {
    return { status: "invalid-rarity" };
  }
  const rarity = input.rarity as CrateRarity;

  await connectDatabase();

  const player = await PlayerModel.findOne({ wallet: input.wallet })
    .select({ accessRevoked: 1 })
    .lean<{ accessRevoked: boolean }>();
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const relicType = `${rarity}_relics`;

  // Atomic relic burn — also blocks burning the listed portion of a stack.
  const debited = await RelicModel.findOneAndUpdate(
    {
      wallet: input.wallet,
      type: relicType,
      amount: { $gte: FORGE_RELIC_COST },
    },
    { $inc: { amount: -FORGE_RELIC_COST, version: 1 } },
    { new: true },
  ).lean<{ amount: number; market: { listed: boolean; amount: number } }>();

  if (!debited) {
    const have = await RelicModel.findOne({
      wallet: input.wallet,
      type: relicType,
    })
      .select({ amount: 1 })
      .lean<{ amount: number }>();
    return {
      status: "insufficient-relics",
      required: FORGE_RELIC_COST,
      have: have?.amount ?? 0,
    };
  }

  // If the debit pushed held below the listed amount, snap market.amount down.
  if (
    debited.market.listed &&
    debited.market.amount > debited.amount
  ) {
    await RelicModel.updateOne(
      { wallet: input.wallet, type: relicType },
      { $set: { "market.amount": debited.amount } },
    );
  }

  const counter = await CrateCountModel.findOneAndUpdate(
    { supply: "total" },
    { $inc: { count: 1 } },
    { new: true, upsert: true },
  ).lean<{ count: number }>();
  const item_number = counter?.count ?? 1;

  const name =
    rarity.charAt(0).toUpperCase() + rarity.slice(1) + " Sealed Chest";

  await CrateModel.create({
    item_number,
    name,
    rarity,
    owner: input.wallet,
    image: `ipfs://mareth/chest/${rarity}.png`,
    equipped: false,
    burnt: false,
    source: "forge",
    chainMint: null,
  });

  await NftDropModel.create({
    requestId: input.requestId,
    item_number,
    name,
    rarity,
    owner: input.wallet,
    source: "forge",
  }).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });

  return {
    status: "ok",
    item_number,
    rarity,
    relicsRemaining: debited.amount,
  };
}
