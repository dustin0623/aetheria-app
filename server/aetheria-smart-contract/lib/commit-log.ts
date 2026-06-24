/**
 * WS commit log — the off-chain analogue of TerraCore's block history.
 *
 * Every successfully committed intent appends one row here, keyed by
 * the monotonic `tick`. On reconnect, clients send their last seen
 * tick and we replay anything newer that they're entitled to see.
 *
 * Separate from `event-log` (idempotency store) because:
 *   - event-log is keyed by requestId, not tick
 *   - tick is a WS-process concept; REST callers don't have one
 *   - we want a 30-day TTL here without affecting REST replays
 */
import mongoose, { Schema, type Model } from "mongoose";
import { connectDatabase } from "../../../lib/config/database";

export interface CommitLogDoc {
  tick: number;
  requestId: string;
  event: string;
  /** Owning player (Hive-style username / wallet). */
  playerId: string;
  /** Room channel this commit should fan out to, if any. */
  roomId?: string;
  result: unknown;
  createdAt?: Date;
}

const CommitLogSchema = new Schema<CommitLogDoc>(
  {
    tick: { type: Number, required: true, unique: true },
    requestId: { type: String, required: true },
    event: { type: String, required: true },
    playerId: { type: String, required: true, index: true },
    roomId: { type: String, index: true },
    result: { type: Schema.Types.Mixed },
  },
  { collection: "aetheria-commit-log", timestamps: true },
);

// 30-day retention (per implementation plan).
CommitLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 30 },
);
CommitLogSchema.index({ playerId: 1, tick: 1 });

export const CommitLogModel: Model<CommitLogDoc> =
  (mongoose.models.AetheriaCommitLog as Model<CommitLogDoc>) ||
  mongoose.model<CommitLogDoc>("AetheriaCommitLog", CommitLogSchema);

export async function appendCommit(doc: CommitLogDoc): Promise<void> {
  await connectDatabase();
  try {
    await CommitLogModel.create(doc);
  } catch (err: unknown) {
    // Duplicate tick should be impossible (single-process writer); if it
    // happens we want to know but not crash the commit loop.
    if ((err as { code?: number })?.code !== 11000) throw err;
  }
}

export async function loadMaxTick(): Promise<number> {
  await connectDatabase();
  const top = await CommitLogModel.findOne()
    .sort({ tick: -1 })
    .select({ tick: 1, _id: 0 })
    .lean<{ tick: number }>();
  return top?.tick ?? 0;
}

export async function commitsSince(
  playerId: string,
  lastTick: number,
  limit = 500,
): Promise<CommitLogDoc[]> {
  await connectDatabase();
  return CommitLogModel.find({ playerId, tick: { $gt: lastTick } })
    .sort({ tick: 1 })
    .limit(limit)
    .lean<CommitLogDoc[]>();
}