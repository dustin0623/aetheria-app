/**
 * Idempotent seeders for Phase 8.
 *
 * `seedItemTemplates()` upserts every entry from `templates.ts` into the
 * `item-templates` collection so `open-chest` can resolve any rolled id.
 * `ensureCounters()` makes sure the `item-count` / `crate-count` totals
 * exist with `{ supply: 'total', count: 0 }` — first mint will $inc them.
 * `ensurePriceFeed()` seeds a sane default chest oracle row.
 *
 * Safe to call on every cold start.
 */
import { upsertItemTemplates } from "./repository.server";
import { ensureItemCounter } from "../item-count/repository.server";
import { ensureCrateCounter } from "../crate-count/repository.server";
import { ensurePriceFeed } from "../price-feed/repository.server";
import { ITEM_TEMPLATES } from "./templates";

export async function seedItemTemplates(): Promise<{ upserted: number }> {
  return upsertItemTemplates(ITEM_TEMPLATES);
}

export async function ensureCounters(): Promise<void> {
  await ensureItemCounter();
  await ensureCrateCounter();
}

export { ensurePriceFeed };

export async function bootstrapNft(): Promise<{ upserted: number }> {
  const out = await seedItemTemplates();
  await ensureCounters();
  await ensurePriceFeed();
  return out;
}
