/**
 * Shared, mutable runtime context for the Aetheria WS smart-contract
 * process. Mirrors `services/context.js` + `services/smart-contract/context.js`
 * in the TerraCore reference.
 *
 * One module, one process: everything that needs cross-file access
 * (connection registry, tick counter, last-event timestamps for the
 * heartbeat watchdog) hangs off this object.
 */
/** Loosely typed to avoid a build-time dep on `ws`. The real socket is
 *  attached at runtime by `gateway.ts`. */
type WebSocketLike = {
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
  readyState: number;
};

export interface ConnectionState {
  socket: WebSocketLike;
  playerId: string;
  wallet?: string;
  subscribedRooms: Set<string>;
  lastSeenTick: number;
  lastPongAt: number;
  /** Token-bucket state for rate limiting (filled in queue.ts). */
  rate: { tokens: number; updatedAt: number };
}

export interface SmartContractContext {
  /** Monotonic commit counter. Replaces TerraCore's `blockId@trxId`. */
  tick: number;
  /** Wall-clock of the last successfully committed intent. */
  lastCommitAt: number;
  /** Wall-clock of the last received WS frame (any kind). */
  lastFrameAt: number;
  /** playerId -> connection. One socket per player (latest wins). */
  connections: Map<string, ConnectionState>;
  /** roomId -> set of playerIds subscribed. */
  rooms: Map<string, Set<string>>;
  /** Set once during boot; closed on shutdown. */
  shuttingDown: boolean;
}

export const ctx: SmartContractContext = {
  tick: 0,
  lastCommitAt: Date.now(),
  lastFrameAt: Date.now(),
  connections: new Map(),
  rooms: new Map(),
  shuttingDown: false,
};