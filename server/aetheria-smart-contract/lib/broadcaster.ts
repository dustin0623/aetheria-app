/**
 * Fan-out for `state.update` / `event.applied` frames. Three scopes:
 *
 *   player  -> the owner of the intent
 *   room    -> everyone subscribed to a logical room (e.g. a raid)
 *   global  -> every connected socket (rare; market ticks, boss spawns)
 *
 * Mirrors the role of `services/smart-contract/lib/webhooks.js` plus the
 * implicit "tell every client about new state" half of TerraCore's
 * checkTransactions loop.
 */
import { ctx } from "../context";
import type { ServerFrame } from "./protocol";

function safeSend(playerId: string, frame: ServerFrame): void {
  const conn = ctx.connections.get(playerId);
  if (!conn) return;
  try {
    conn.socket.send(JSON.stringify(frame));
  } catch {
    ctx.connections.delete(playerId);
  }
}

export function sendToPlayer(playerId: string, frame: ServerFrame): void {
  safeSend(playerId, frame);
}

export function broadcastRoom(roomId: string, frame: ServerFrame): void {
  const members = ctx.rooms.get(roomId);
  if (!members) return;
  for (const playerId of members) safeSend(playerId, frame);
}

export function broadcastGlobal(frame: ServerFrame): void {
  for (const playerId of ctx.connections.keys()) safeSend(playerId, frame);
}