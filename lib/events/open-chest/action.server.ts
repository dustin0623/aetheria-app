/**
 * Event: open-chest (Phase 8)
 *
 * Burns a Sealed Chest owned by the caller and mints a rolled item.
 * Roll pipeline (mirrors `open_crate` in TerraCore `crates.js`):
 *
 *   seed   = `${requestId}@${serverTs}@${nonce}-chest`
 *   roll   = generateRandomNumber(seed, 0, 99999)  → rarity ladder
 *   rng()  = seedrandom(seed + '-' + depth)        → type, id, attrs
 *
 * Atomic chest burn: `findOneAndUpdate({ owner, _id, burnt:false })`
 * → `$set: { burnt: true, owner: null }`. If null is returned the
 * chest is gone / not ours / already opened.
 *
 * Reroll loop: when the rolled template `id` is already at `max_supply`
 * or `att_count < rarity_index`, the depth counter advances and the
 * seeded rng is re-derived. Max depth 5; failure returns
 * `reroll-exhausted` and the chest stays burnt (TerraCore behaviour).
 */
import seedrandom from "seedrandom";
import { Types } from "mongoose";
import { connectDatabase } from "../../config/database";
import {
  pickItemType,
  pickTemplateId,
  rollItemAttributes,
  rollItemRarity,
  type CrateRarity,
  type ItemRarity,
  type ItemType,
} from "../../modules/nft/crate-loot";
import { generateRandomNumber } from "../../modules/rng/logic";
import {
  CrateModel,
  ItemCountModel,
  ItemModel,
  ItemTemplateModel,
  NftMintModel,
} from "../../modules/nft/models.server";
import { PlayerModel } from "../../modules/players/model.server";

export interface OpenChestInput {
  requestId: string;
  wallet: string;
  crateId: string;
}

export type OpenChestResult =
  | {
      status: "ok";
      item_number: number;
      id: number;
      type: ItemType;
      rarity: ItemRarity;
      attributes: {
        damage: number;
        defense: number;
        engineering: number;
        dodge: number;
        crit: number;
        luck: number;
      };
      seed: string;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "invalid-crate-id" }
  | { status: "chest-not-found" }
  | { status: "reroll-exhausted" };

const MAX_DEPTH = 5;

export async function execute(input: OpenChestInput): Promise<OpenChestResult> {
  if (!Types.ObjectId.isValid(input.crateId)) {
    return { status: "invalid-crate-id" };
  }

  await connectDatabase();

  const player = await PlayerModel.findOne({ wallet: input.wallet }).lean<{
    accessRevoked: boolean;
  }>();
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  // Atomic burn: claim ownership of the chest in one update.
  const burnt = await CrateModel.findOneAndUpdate(
    {
      _id: new Types.ObjectId(input.crateId),
      owner: input.wallet,
      burnt: false,
      "market.listed": false,
    } as Record<string, unknown>,
    { $set: { burnt: true, owner: null, equipped: false } },
    { new: true },
  ).lean<{ rarity: CrateRarity }>();

  if (!burnt) return { status: "chest-not-found" };
  const crateRarity = burnt.rarity;

  const now = Date.now();
  const nonce = Math.floor(Math.random() * 1_000_000);
  const seed = `${input.requestId}@${now}@${nonce}-chest`;
  const baseRoll = generateRandomNumber(seed, 0, 99999);

  for (let depth = 0; depth < MAX_DEPTH; depth += 1) {
    const rng = seedrandom(`${seed}-${depth}`);
    const type = pickItemType(rng);
    const rarity = rollItemRarity(crateRarity, baseRoll);
    const id = pickTemplateId(type, rng);

    const template = await ItemTemplateModel.findOne({ id }).lean<{
      id: number;
      name: string;
      description: string;
      image: string | null;
      edition: string;
      max_supply: number;
    }>();
    if (!template) continue; // template missing → reroll

    const print = (await ItemModel.countDocuments({ id })) + 1;
    if (print > template.max_supply) continue;

    const attrs = rollItemAttributes(type, rarity, rng);
    if (attrs.att_count < attrs.rarity_index) continue;

    // Reserve a serialised item_number.
    const counter = await ItemCountModel.findOneAndUpdate(
      { supply: "total" },
      { $inc: { count: 1 } },
      { new: true, upsert: true },
    ).lean<{ count: number }>();
    const item_number = counter?.count ?? 1;

    await ItemModel.create({
      item_number,
      id: template.id,
      name: template.name,
      edition: template.edition,
      print,
      max_supply: template.max_supply,
      description: template.description,
      image: template.image,
      owner: input.wallet,
      type,
      rarity,
      equipped: false,
      burnt: false,
      salvaged: false,
      attributes: attrs.attributes,
      chainMint: null,
      level: 1,
      version: 1,
    });

    await NftMintModel.create({
      requestId: input.requestId,
      item_number,
      id: template.id,
      type,
      rarity,
      owner: input.wallet,
      attributes: attrs.attributes,
      edition: template.edition,
      seed,
      roll: baseRoll,
    });

    return {
      status: "ok",
      item_number,
      id: template.id,
      type,
      rarity,
      attributes: attrs.attributes,
      seed,
    };
  }

  return { status: "reroll-exhausted" };
}
