/**
 * Idempotent seeders for Phase 8.
 *
 * `seedItemTemplates()` upserts every entry from `templates.ts` into the
 * `item-templates` collection so `open-chest` can resolve any rolled id.
 * `ensureCounters()` makes sure the `item-count` / `crate-count` totals
 * exist with `{ supply: 'total', count: 0 }` — first mint will $inc them.
 * `ensurePriceFeed()` seeds a sane default chest oracle row.
 *
 * Called from `lib/modules/nft/bootstrap.server.ts` and safe to call on
 * every cold start.
 */
import { connectDatabase } from "../../config/database";
import {
  CrateCountModel,
  ItemCountModel,
  ItemTemplateModel,
  PriceFeedModel,
} from "./models.server";
import { ITEM_TEMPLATES } from "./templates";

export async function seedItemTemplates(): Promise<{ upserted: number }> {
  await connectDatabase();
  const ops = ITEM_TEMPLATES.map((tpl) => ({
    updateOne: {
      filter: { id: tpl.id },
      update: {
        $set: {
          name: tpl.name,
          type: tpl.type,
          edition: tpl.edition,
          max_supply: tpl.max_supply,
          description: tpl.description,
          image: tpl.image,
        },
        $setOnInsert: {
          id: tpl.id,
          attributes: {
            damage: 0,
            defense: 0,
            engineering: 0,
            dodge: 0,
            crit: 0,
            luck: 0,
          },
        },
      },
      upsert: true,
    },
  }));
  const res = await ItemTemplateModel.bulkWrite(ops, { ordered: false });
  return { upserted: res.upsertedCount ?? 0 };
}

export async function ensureCounters(): Promise<void> {
  await connectDatabase();
  await Promise.all([
    ItemCountModel.updateOne(
      { supply: "total" },
      { $setOnInsert: { supply: "total", count: 0 } },
      { upsert: true },
    ),
    CrateCountModel.updateOne(
      { supply: "total" },
      { $setOnInsert: { supply: "total", count: 0 } },
      { upsert: true },
    ),
  ]);
}

export async function ensurePriceFeed(): Promise<void> {
  await connectDatabase();
  await PriceFeedModel.updateOne(
    { key: "live" },
    {
      $setOnInsert: {
        key: "live",
        price: 1000,
        scrap_usd: 0.0001,
      },
    },
    { upsert: true },
  );
}

export async function bootstrapNft(): Promise<{ upserted: number }> {
  const out = await seedItemTemplates();
  await ensureCounters();
  await ensurePriceFeed();
  return out;
}
