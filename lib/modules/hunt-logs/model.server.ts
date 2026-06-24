/**
 * `hunt_logs` — append-only audit of every Abyssal Hunt resolution.
 * Stores the deterministic seed so any hunt can be replayed and verified.
 */
import mongoose, { Schema, type Model } from "mongoose";

export interface HuntLogDoc {
  requestId: string;
  wallet: string;
  trench: string;
  seed: string;
  serverTimestamp: number;
  nonce: number;
  outcome: "hit" | "miss";
  rarity: string;
  /** Shards awarded on miss, else 0. */
  shards: number;
  /** Drop kind on hit: `consumable | crate`, else null. */
  dropKind: string | null;
  /** Consumable type if dropKind === 'consumable', else null. */
  consumableType: string | null;
  biolumenSpent: number;
  experienceAwarded: number;
  createdAt: Date;
  updatedAt: Date;
}

const HuntLogSchema = new Schema<HuntLogDoc>(
  {
    requestId: { type: String, required: true },
    wallet: { type: String, required: true },
    trench: { type: String, required: true },
    seed: { type: String, required: true },
    serverTimestamp: { type: Number, required: true },
    nonce: { type: Number, required: true },
    outcome: { type: String, required: true },
    rarity: { type: String, required: true },
    shards: { type: Number, default: 0 },
    dropKind: { type: String, default: null },
    consumableType: { type: String, default: null },
    biolumenSpent: { type: Number, default: 0 },
    experienceAwarded: { type: Number, default: 0 },
  },
  { collection: "hunt_logs", timestamps: true },
);

HuntLogSchema.index({ requestId: 1 }, { unique: true });
HuntLogSchema.index({ wallet: 1, createdAt: -1 });
HuntLogSchema.index({ trench: 1, createdAt: -1 });

export const HuntLogModel: Model<HuntLogDoc> =
  (mongoose.models.HuntLog as Model<HuntLogDoc>) ||
  mongoose.model<HuntLogDoc>("HuntLog", HuntLogSchema);
