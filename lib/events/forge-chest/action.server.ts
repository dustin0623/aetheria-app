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
import { createCrate } from "../../modules/crates/repository.server";
import { insertNftDrop } from "../../modules/nft-drops/repository.server";
import { nextCrateNumber } from "../../modules/crate-count/repository.server";
import { findPlayerAccessAndScrap } from "../../modules/players/repository.server";
import {
  debitRelicForForge,
  findRelicBalance,
  snapRelicMarketAmount,
} from "../../modules/relics/repository.server";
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

  const player = await findPlayerAccessAndScrap(input.wallet);
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const relicType = `${rarity}_relics`;

  // Atomic relic burn — also blocks burning the listed portion of a stack.
  const debited = await debitRelicForForge({
    wallet: input.wallet,
    relicType,
    amount: FORGE_RELIC_COST,
  });

  if (!debited) {
    const have = await findRelicBalance(input.wallet, relicType);
    return {
      status: "insufficient-relics",
      required: FORGE_RELIC_COST,
      have: have?.amount ?? 0,
    };
  }

  // If the debit pushed held below the listed amount, snap market.amount down.
  if (debited.market.listed && debited.market.amount > debited.amount) {
    await snapRelicMarketAmount(input.wallet, relicType, debited.amount);
  }

  const item_number = await nextCrateNumber();

  const name =
    rarity.charAt(0).toUpperCase() + rarity.slice(1) + " Sealed Chest";

  await createCrate({
    item_number,
    name,
    rarity,
    owner: input.wallet,
    image: `ipfs://mareth/chest/${rarity}.png`,
    source: "forge",
  });

  await insertNftDrop({
    requestId: input.requestId,
    item_number,
    name,
    rarity,
    owner: input.wallet,
    source: "forge",
  });

  return {
    status: "ok",
    item_number,
    rarity,
    relicsRemaining: debited.amount,
  };
}
