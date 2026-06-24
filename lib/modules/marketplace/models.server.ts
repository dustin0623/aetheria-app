/**
 * Phase 11 — Marketplace + consumables Mongo collections.
 *
 *   consumables             — per-player stacked balances + market subdoc
 *   marketplace-logs        — append-only audit (list / delist / buy)
 *   marketplace-treasury    — singleton accumulator for the 5% fee skim
 *
 * Items (`items` collection, Phase 8) and relics (`relics`, Phase 9)
 * already exist. Items carry a `market` subdoc on the row itself; relics
 * and consumables do too, since stacked goods need to know listed-vs-held
 * separately. The relic schema was extended in Phase 11 to accept a
 * `market` subdoc; older rows default to an unlisted market via the
 * `$setOnInsert` / `$set` paths in the events.
 */
import mongoose, { Schema, type Model } from "mongoose";

import type { ListingKind } from "../marketplace-logs/logic";

export const MARKET_SUBDOC = {
  listed: { type: Boolean, default: false },
  amount: { type: Number, default: 0 },
  price: { type: Number, default: 0 },
  seller: { type: String, default: null },
  created: { type: Number, default: 0 },
  sold: { type: Number, default: 0 },
};

// ---------- consumables ----------
export interface ConsumableMarket {
  listed: boolean;
  amount: number;
  price: number;
  seller: string | null;
  created: number;
  sold: number;
}

export interface ConsumableDoc {
  wallet: string;
  username: string;
  type: string; // e.g. "ward_consumable"
  amount: number;
  market: ConsumableMarket;
  version: number;
}

const ConsumableSchema = new Schema<ConsumableDoc>(
  {
    wallet: { type: String, required: true },
    username: { type: String, required: true },
    type: { type: String, required: true },
    amount: { type: Number, default: 0 },
    market: { type: MARKET_SUBDOC, default: () => ({}) },
    version: { type: Number, default: 1 },
  },
  { collection: "consumables", timestamps: true },
);
ConsumableSchema.index({ wallet: 1, type: 1 }, { unique: true });
ConsumableSchema.index({ "market.listed": 1, type: 1 });

export const ConsumableModel: Model<ConsumableDoc> =
  (mongoose.models.Consumable as Model<ConsumableDoc>) ||
  mongoose.model<ConsumableDoc>("Consumable", ConsumableSchema);

// ---------- marketplace-logs ----------
export type MarketplaceAction = "list" | "delist" | "buy";

export interface MarketplaceLogDoc {
  requestId: string;
  action: MarketplaceAction;
  kind: ListingKind;
  /** For `item`: item_number. For relic/consumable: type string. */
  refId: string;
  seller: string;
  buyer: string | null;
  unitPrice: number;
  qty: number;
  total: number;
  fee: number;
  time: Date;
}
const MarketplaceLogSchema = new Schema<MarketplaceLogDoc>(
  {
    requestId: { type: String, required: true },
    action: { type: String, required: true },
    kind: { type: String, required: true },
    refId: { type: String, required: true },
    seller: { type: String, required: true },
    buyer: { type: String, default: null },
    unitPrice: { type: Number, default: 0 },
    qty: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    fee: { type: Number, default: 0 },
    time: { type: Date, default: () => new Date() },
  },
  { collection: "marketplace-logs", timestamps: false },
);
MarketplaceLogSchema.index({ requestId: 1, action: 1 }, { unique: true });
MarketplaceLogSchema.index({ seller: 1, time: -1 });
MarketplaceLogSchema.index({ buyer: 1, time: -1 });

export const MarketplaceLogModel: Model<MarketplaceLogDoc> =
  (mongoose.models.MarketplaceLog as Model<MarketplaceLogDoc>) ||
  mongoose.model<MarketplaceLogDoc>("MarketplaceLog", MarketplaceLogSchema);

// ---------- marketplace-treasury ----------
export interface MarketplaceTreasuryDoc {
  key: string; // singleton 'fees'
  balance: number;
  lifetimeFees: number;
  lifetimeVolume: number;
}
const MarketplaceTreasurySchema = new Schema<MarketplaceTreasuryDoc>(
  {
    key: { type: String, required: true },
    balance: { type: Number, default: 0 },
    lifetimeFees: { type: Number, default: 0 },
    lifetimeVolume: { type: Number, default: 0 },
  },
  { collection: "marketplace-treasury", timestamps: true },
);
MarketplaceTreasurySchema.index({ key: 1 }, { unique: true });

export const MarketplaceTreasuryModel: Model<MarketplaceTreasuryDoc> =
  (mongoose.models.MarketplaceTreasury as Model<MarketplaceTreasuryDoc>) ||
  mongoose.model<MarketplaceTreasuryDoc>(
    "MarketplaceTreasury",
    MarketplaceTreasurySchema,
  );
