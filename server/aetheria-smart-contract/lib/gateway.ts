/**
 * WebSocket gateway. Owns the upgrade handshake, Supabase cookie auth,
 * and the connection registry.
 *
 * In TerraCore this role is played by the Hive L1 / HE streams in
 * `services/app.js`. Here the "stream" is the union of every connected
 * client socket.
 *
 * The actual `ws.WebSocketServer` wiring is deferred to `index.ts` so
 * this file stays import-cheap and unit-testable.
 */
import { verifySession } from "../../../lib/modules/auth/session-token.server";
import { SESSION_COOKIE_NAME } from "../../../lib/modules/auth/session-cookie.server";
import { ctx, type ConnectionState } from "../context";
import { handleRawFrame } from "./handlers";

export interface GatewayAttachInput {
  socket: ConnectionState["socket"];
  playerId: string;
  wallet?: string;
}

export function attachConnection(input: GatewayAttachInput): ConnectionState {
  // One socket per player — replace any previous live connection.
  const existing = ctx.connections.get(input.playerId);
  if (existing) {
    try {
      existing.socket.close(4001, "replaced-by-newer-connection");
    } catch {
      // ignore
    }
  }
  const state: ConnectionState = {
    socket: input.socket,
    playerId: input.playerId,
    wallet: input.wallet,
    subscribedRooms: new Set(),
    lastSeenTick: ctx.tick,
    lastPongAt: Date.now(),
    rate: { tokens: 20, updatedAt: Date.now() },
  };
  ctx.connections.set(input.playerId, state);
  return state;
}

export function detachConnection(playerId: string): void {
  const conn = ctx.connections.get(playerId);
  if (!conn) return;
  for (const roomId of conn.subscribedRooms) {
    const members = ctx.rooms.get(roomId);
    if (!members) continue;
    members.delete(playerId);
    if (members.size === 0) ctx.rooms.delete(roomId);
  }
  ctx.connections.delete(playerId);
}

export function routeMessage(playerId: string, raw: string): void {
  handleRawFrame(playerId, raw);
}

/**
 * Parse the WS upgrade `Cookie` header, find the Mareth session JWT,
 * verify it via the same HS256 helper REST uses, and return the
 * authenticated identity.
 */
export async function authenticateUpgrade(
  cookieHeader: string | undefined,
): Promise<{ playerId: string; wallet: string; username?: string } | null> {
  if (!cookieHeader) return null;
  const token = parseCookie(cookieHeader, SESSION_COOKIE_NAME);
  if (!token) return null;
  const claims = await verifySession(token);
  if (!claims?.wallet) return null;
  return {
    playerId: claims.wallet,
    wallet: claims.wallet,
    username: claims.username,
  };
}

function parseCookie(header: string, name: string): string | null {
  const parts = header.split(/;\s*/);
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    if (k !== name) continue;
    const v = part.slice(eq + 1).trim();
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  }
  return null;
}