import mongoose, { Schema, type Model } from "mongoose";
import type { ListingKind } from "../marketplace/logic";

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
