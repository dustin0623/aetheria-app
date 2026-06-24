/**
 * Per-player FIFO + single global commit loop. This is the WS analogue
 * of `services/smart-contract/lib/queue.js` in TerraCore.
 *
 * TerraCore's queue persists pending ops to Mongo (`transactions`
 * collection) and a separate `checkTransactions()` loop drains it. We
 * don't need durable enqueue here — if the process dies, clients reissue
 * the intent with the same `requestId` and the `event-log` idempotency
 * guarantee makes the retry safe.
 */
import { dispatch, type EventName } from "../../../lib/events/dispatch";
import { ctx } from "../context";
import { sendToPlayer } from "./broadcaster";
import { appendCommit } from "./commit-log";
import { nextTick } from "./tick";

interface QueuedIntent {
  playerId: string;
  requestId: string;
  event: EventName;
  payload: unknown;
  wallet?: string;
}

const RATE_BURST = 20;
const RATE_REFILL_PER_SEC = 5;

const playerQueues = new Map<string, QueuedIntent[]>();
let committing = false;

function takeToken(playerId: string): boolean {
  const conn = ctx.connections.get(playerId);
  if (!conn) return false;
  const now = Date.now();
  const elapsed = (now - conn.rate.updatedAt) / 1000;
  conn.rate.tokens = Math.min(
    RATE_BURST,
    conn.rate.tokens + elapsed * RATE_REFILL_PER_SEC,
  );
  conn.rate.updatedAt = now;
  if (conn.rate.tokens < 1) return false;
  conn.rate.tokens -= 1;
  return true;
}

export function enqueueIntent(intent: QueuedIntent): {
  accepted: boolean;
  reason?: string;
} {
  if (!takeToken(intent.playerId))
    return { accepted: false, reason: "RATE_LIMITED" };
  const q = playerQueues.get(intent.playerId) ?? [];
  q.push(intent);
  playerQueues.set(intent.playerId, q);
  void drain();
  return { accepted: true };
}

async function drain(): Promise<void> {
  if (committing) return;
  committing = true;
  try {
    while (true) {
      const next = pickNext();
      if (!next) break;
      await commit(next);
    }
  } finally {
    committing = false;
  }
}

function pickNext(): QueuedIntent | null {
  // Round-robin across player queues to keep one noisy player from
  // starving the others.
  for (const [playerId, q] of playerQueues) {
    const head = q.shift();
    if (q.length === 0) playerQueues.delete(playerId);
    if (head) return head;
  }
  return null;
}

async function commit(intent: QueuedIntent): Promise<void> {
  const tick = nextTick();
  sendToPlayer(intent.playerId, {
    type: "ack",
    requestId: intent.requestId,
    tick,
  });

  const result = await dispatch({
    event: intent.event,
    requestId: intent.requestId,
    wallet: intent.wallet,
    payload: intent.payload,
  });

  if (result.status === "ok") {
    await appendCommit({
      tick,
      requestId: intent.requestId,
      event: intent.event,
      playerId: intent.playerId,
      result: result.result,
    });
    const conn = ctx.connections.get(intent.playerId);
    if (conn) conn.lastSeenTick = tick;
    sendToPlayer(intent.playerId, {
      type: "event.applied",
      tick,
      event: intent.event,
      result: result.result,
    });
  } else if (result.status === "unknown-event") {
    sendToPlayer(intent.playerId, {
      type: "error",
      requestId: intent.requestId,
      code: "UNKNOWN_EVENT",
      message: `No handler registered for "${intent.event}"`,
    });
  } else {
    sendToPlayer(intent.playerId, {
      type: "error",
      requestId: intent.requestId,
      code: "DISPATCH_ERROR",
      message: result.error,
    });
  }
}