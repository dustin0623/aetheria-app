/**
 * Fixed 30 s ping/pong. Evicts any connection that misses two pongs.
 * Mirrors the TerraCore unified heartbeat in `services/app.js`.
 */
import { ctx } from "../context";

export const HEARTBEAT_INTERVAL_MS = 30_000;
export const MAX_MISSED_PONGS = 2;

export function startHeartbeat(): NodeJS.Timeout {
  return setInterval(() => {
    const now = Date.now();
    for (const [playerId, conn] of ctx.connections) {
      const age = now - conn.lastPongAt;
      if (age > HEARTBEAT_INTERVAL_MS * MAX_MISSED_PONGS) {
        try {
          conn.socket.close(4408, "heartbeat-timeout");
        } catch {
          // socket already dead
        }
        ctx.connections.delete(playerId);
        continue;
      }
      try {
        conn.socket.send(JSON.stringify({ type: "ping" }));
      } catch {
        ctx.connections.delete(playerId);
      }
    }
  }, HEARTBEAT_INTERVAL_MS);
}