/**
 * Event log — idempotency store for the server-function dispatcher.
 *
 * Every event execution is keyed by (requestId, event). The dispatcher
 * uses `reserveEvent` to upsert a placeholder before mutating state; if
 * the doc already existed, the call is a duplicate retry and the cached
 * result is returned instead of re-running the handler.
 */
import { connectDatabase } from "../../config/database";
import { EventLogModel, type EventLogDoc } from "./model.server";

export interface ReserveResult {
  /** True when this caller created the placeholder; false on duplicate. */
  reserved: boolean;
  existing?: EventLogDoc;
}

export async function reserveEvent(input: {
  requestId: string;
  event: string;
  wallet?: string;
}): Promise<ReserveResult> {
  await connectDatabase();
  try {
    await EventLogModel.create({
      requestId: input.requestId,
      event: input.event,
      wallet: input.wallet,
      status: "ok", // overwritten on completion
    });
    return { reserved: true };
  } catch (err: unknown) {
    // Duplicate-key error → another caller already reserved.
    const code = (err as { code?: number })?.code;
    if (code === 11000) {
      const existing = await EventLogModel.findOne({
        requestId: input.requestId,
        event: input.event,
      }).lean<EventLogDoc>();
      return { reserved: false, existing: existing ?? undefined };
    }
    throw err;
  }
}

export async function completeEvent(input: {
  requestId: string;
  event: string;
  status: "ok" | "error";
  result?: unknown;
}): Promise<void> {
  await connectDatabase();
  await EventLogModel.updateOne(
    { requestId: input.requestId, event: input.event },
    { $set: { status: input.status, result: input.result } },
  );
}
