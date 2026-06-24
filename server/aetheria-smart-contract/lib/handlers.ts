/**
 * Frame -> intent router. Mirrors `services/smart-contract/lib/handlers.js`
 * in TerraCore (which turns a Hive custom_json op into a queued
 * transaction).
 *
 * Here, each incoming `intent` frame is validated, the event name is
 * checked against the registry whitelist, and the payload is enqueued
 * for the global commit loop.
 */
import type { EventName } from "../../../lib/events/dispatch";
import { ctx } from "../context";
import { broadcastRoom, sendToPlayer } from "./broadcaster";
import { commitsSince } from "./commit-log";
import { ClientFrame, MAX_FRAME_BYTES } from "./protocol";
import { enqueueIntent } from "./queue";

/**
 * Allowlist of WS-callable events. Start narrow; widen per phase. Every
 * name here must exist in `lib/events/dispatch.ts` REGISTRY.
 */
const WS_EVENT_ALLOWLIST: ReadonlySet<EventName> = new Set<EventName>([
  "login-player",
  "claim-username",
  "hunt-boss",
  "raid-player",
  "start-quest",
  "collect-quest",
  "stake",
  "unstake",
  "claim-rewards",
  "buy-chest",
  "open-chest",
  "salvage-item",
  "equip-item",
  "unequip-item",
  "use-consumable",
  "list-item",
  "delist-item",
  "buy-item",
  "forge-chest",
  "upgrade-stat",
]);

export function handleRawFrame(playerId: string, raw: string): void {
  ctx.lastFrameAt = Date.now();

  if (raw.length > MAX_FRAME_BYTES) {
    const conn = ctx.connections.get(playerId);
    conn?.socket.close(4413, "frame-too-large");
    return;
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    sendToPlayer(playerId, {
      type: "error",
      code: "BAD_JSON",
      message: "frame is not valid JSON",
    });
    return;
  }

  const parsed = ClientFrame.safeParse(json);
  if (!parsed.success) {
    sendToPlayer(playerId, {
      type: "error",
      code: "BAD_FRAME",
      message: parsed.error.message,
    });
    return;
  }
  const frame = parsed.data;

  switch (frame.type) {
    case "pong": {
      const conn = ctx.connections.get(playerId);
      if (conn) conn.lastPongAt = Date.now();
      return;
    }
    case "subscribe": {
      if (frame.scope === "room" && frame.roomId) {
        const members = ctx.rooms.get(frame.roomId) ?? new Set<string>();
        members.add(playerId);
        ctx.rooms.set(frame.roomId, members);
        ctx.connections.get(playerId)?.subscribedRooms.add(frame.roomId);
        broadcastRoom(frame.roomId, {
          type: "state.update",
          scope: "room",
          patch: { joined: playerId },
        });
      }
      return;
    }
    case "resume": {
      void replayMissedCommits(playerId, frame.lastTick);
      return;
    }
    case "intent": {
      if (!WS_EVENT_ALLOWLIST.has(frame.event as EventName)) {
        sendToPlayer(playerId, {
          type: "error",
          requestId: frame.requestId,
          code: "EVENT_NOT_WS",
          message: `Event "${frame.event}" is not exposed over WS`,
        });
        return;
      }
      const conn = ctx.connections.get(playerId);
      const result = enqueueIntent({
        playerId,
        requestId: frame.requestId,
        event: frame.event as EventName,
        payload: frame.payload,
        wallet: conn?.wallet,
      });
      if (!result.accepted) {
        sendToPlayer(playerId, {
          type: "error",
          requestId: frame.requestId,
          code: result.reason ?? "REJECTED",
          message: "intent rejected",
        });
      }
      return;
    }
  }
}

async function replayMissedCommits(
  playerId: string,
  lastTick: number,
): Promise<void> {
  try {
    const rows = await commitsSince(playerId, lastTick);
    for (const row of rows) {
      sendToPlayer(playerId, {
        type: "event.applied",
        tick: row.tick,
        event: row.event,
        result: row.result,
      });
    }
    const conn = ctx.connections.get(playerId);
    if (conn && rows.length > 0) conn.lastSeenTick = rows[rows.length - 1].tick;
  } catch (err) {
    sendToPlayer(playerId, {
      type: "error",
      code: "RESUME_FAILED",
      message: err instanceof Error ? err.message : String(err),
    });
  }
}