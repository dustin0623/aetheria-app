import mongoose, { Schema, type Model } from "mongoose";

export interface EventLogDoc {
  requestId: string;
  event: string;
  wallet?: string;
  status: "ok" | "error" | "duplicate";
  result?: unknown;
  createdAt?: Date;
}

const EventLogSchema = new Schema<EventLogDoc>(
  {
    requestId: { type: String, required: true },
    event: { type: String, required: true },
    wallet: { type: String },
    status: { type: String, required: true },
    result: { type: Schema.Types.Mixed },
  },
  { collection: "event-log", timestamps: true },
);

EventLogSchema.index({ requestId: 1, event: 1 }, { unique: true });
EventLogSchema.index({ wallet: 1, createdAt: -1 });

export const EventLogModel: Model<EventLogDoc> =
  (mongoose.models.EventLog as Model<EventLogDoc>) ||
  mongoose.model<EventLogDoc>("EventLog", EventLogSchema);
