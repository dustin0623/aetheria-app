import mongoose, { Schema, type Model } from "mongoose";
import type { ItemRarity, ItemType } from "../nft/crate-loot";

export interface SalvageLogDoc {
  requestId: string;
  wallet: string;
  item_number: number;
  rarity: ItemRarity;
  type: ItemType;
  value: number;
}

const SalvageLogSchema = new Schema<SalvageLogDoc>(
  {
    requestId: { type: String, required: true },
    wallet: { type: String, required: true },
    item_number: { type: Number, required: true },
    rarity: { type: String, required: true },
    type: { type: String, required: true },
    value: { type: Number, required: true },
  },
  { collection: "salvage-log", timestamps: true },
);
SalvageLogSchema.index({ requestId: 1 }, { unique: true });
SalvageLogSchema.index({ wallet: 1 });

export const SalvageLogModel: Model<SalvageLogDoc> =
  (mongoose.models.SalvageLog as Model<SalvageLogDoc>) ||
  mongoose.model<SalvageLogDoc>("SalvageLog", SalvageLogSchema);
