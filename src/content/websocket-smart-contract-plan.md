# WebSocket "Smart Contract" Implementation Plan

This document is a planning artifact. It describes how we will re-implement
TerraCore's on-chain smart-contract model as an off-chain, WebSocket-driven
authoritative game server, while keeping the existing REST/server-function
backend intact. Nothing here is built yet — review and approve before any
code lands in `/server/smart-contract`.

> **Decisions (2026-06-24):** WS is purely additive — the existing REST /
> server-function backend stays as-is and is the source of truth for slow
> paths. `event-log` rows are capped at **30 days**. Heartbeat is a fixed
> **30 s** ping/pong (no adaptive interval in v1). The WS server lives in
> its own folder at **`server/aetheria-smart-contract/`** (own process,
> mirroring `server/worker/`); REST is not modified.

## 1. Why WebSockets instead of a blockchain

TerraCore's Hive smart contract earns three properties from the chain:

1. A single ordered stream of player intents (custom JSON ops in blocks).
2. A deterministic, reproducible execution model (seeded RNG from `blockId@trxId`).
3. An auditable, append-only log every client can replay.

We can reproduce all three without a chain by making one Node process the
sole writer to MongoDB and exposing it over WebSockets:

- The WS server becomes the **ordered intent stream** (one queue per player,
  globally serialized commits).
- A monotonically increasing `tick` + per-intent `requestId` replaces
  `blockId@trxId` as the RNG seed source.
- An append-only `event-log` collection (already present at
  `lib/modules/event-log/`) is the public, replayable history.

No tokens are minted, no chain fees are paid, and players never sign
blockchain transactions. Intents are authenticated by the existing
Supabase session cookie.

## 2. Mapping TerraCore concepts to our stack

| TerraCore (on-chain)              | Our equivalent (off-chain, WS)                       |
| --------------------------------- | ---------------------------------------------------- |
| `hive.api.streamBlock()`          | WS server receives client intents                    |
| Custom JSON op (`sm_*`, `nft_*`)  | Typed event in `lib/events/dispatch.ts`              |
| `blockId@trxId` RNG seed          | `tick:<n>@req:<requestId>` seed                      |
| `transactions` queue              | In-process per-player FIFO + Mongo `event-log`       |
| `hashes` / `rejectedHashes`       | `requestId` idempotency index on `event-log`         |
| `checkTransactions()` broadcaster | WS `state.update` / `event.applied` broadcaster      |
| PM2 heartbeat / restart           | Worker liveness check in `server/worker/`            |
| Hive Engine token mint            | `lib/modules/tokens/*.repository.server.ts` writes   |
| Discord webhooks                  | Reuse `lib/events/.../webhooks` (unchanged)          |

The existing `lib/events/*/action.server.ts` modules already encode the
authoritative game logic (stake, hunt-boss, open-chest, salvage-item,
raid-player, etc.). The WS layer is a thin transport that calls those
same handlers — it does not duplicate game rules.

## 3. Target folder layout

```text
server/
  aetheria-smart-contract/
    index.ts                # WS server bootstrap (attached to existing HTTP server)
    gateway.ts              # Upgrade handler, auth, connection registry
    session.ts              # Per-connection state (playerId, subscriptions, heartbeats)
    intent-queue.ts         # Per-player FIFO, global commit serializer
    tick.ts                 # Monotonic tick generator + RNG seed builder
    dispatch.ts             # Maps WS message types -> lib/events/* handlers
    broadcaster.ts          # Fan-out: player channel, room channel, global channel
    idempotency.ts          # requestId dedup against event-log
    protocol.ts             # Shared message schemas (zod) for client + server
    heartbeat.ts            # Ping/pong + stale connection eviction
    README.md
```

No game logic lives in `server/aetheria-smart-contract/`. Every state mutation goes
through an existing `lib/events/*/action.server.ts` `execute()` function.

## 4. Wire protocol

All frames are JSON. Two top-level shapes:

### 4.1 Client -> Server: `intent`

```json
{
  "type": "intent",
  "requestId": "uuid-v4",
  "event": "hunt-boss",
  "payload": { "bossId": "abyssal-leviathan", "loadout": [] }
}
```

- `requestId` is the idempotency key. Retries with the same id return the
  cached result, never re-execute.
- `event` is one of the keys in `lib/events/dispatch.ts`.
- `payload` is validated by the same zod/schema the action already uses.

### 4.2 Server -> Client: `ack`, `event.applied`, `state.update`, `error`

```json
{ "type": "ack", "requestId": "...", "tick": 18423 }
{ "type": "event.applied", "tick": 18423, "event": "hunt-boss", "result": {} }
{ "type": "state.update", "scope": "player|room|global", "patch": {} }
{ "type": "error", "requestId": "...", "code": "INSUFFICIENT_BALANCE", "message": "..." }
```

`tick` is the monotonic commit counter. Clients use it to detect missed
updates and request a delta replay from `event-log`.

## 5. Execution lifecycle

1. Client opens WS to `/ws/game`. The upgrade handler reuses the Supabase
   session cookie (same path as `requireSupabaseAuth`). Unauthenticated
   sockets are closed with code 4401.
2. `gateway.ts` registers the connection in an in-memory map keyed by
   `playerId`, plus the subscription channels they care about.
3. Inbound `intent` is pushed into the player's FIFO in `intent-queue.ts`.
4. A single global commit loop pops one intent at a time, calls
   `idempotency.check(requestId)`, then invokes
   `dispatch[event](payload, { playerId, tick, seed })`.
5. The handler writes to Mongo (existing repositories) and returns a typed
   result. The commit loop:
   - appends an `event-log` row,
   - sends `ack` + `event.applied` to the originator,
   - publishes `state.update` to the relevant channels.
6. On crash or restart, clients reconnect, send their last seen `tick`,
   and `broadcaster.ts` replays missed `event-log` rows.

## 6. Determinism and replay

- RNG: `createSeed("tick:" + tick + "@req:" + requestId + "@" + context)`
  reusing `lib/modules/rng/logic.ts`. Identical inputs produce identical
  rolls, so we can re-run any historical event from `event-log` and get
  the same outcome.
- Schemas: every event payload is validated server-side; the same zod
  schemas are exported from `protocol.ts` for the client.
- Audit: `event-log` rows store `{ tick, requestId, playerId, event,
  payload, result, seed, createdAt }`. This is the off-chain analogue of
  a block explorer.

## 7. Security model

- Auth: Supabase session cookie on upgrade; no anonymous WS access.
- Authorization: per-event checks already live in
  `lib/modules/auth/gate-check.server.ts` and individual actions; the
  dispatcher calls them unchanged.
- Rate limiting: token bucket per `playerId` in `intent-queue.ts`
  (defaults: 20 intents/sec burst, 5/sec sustained).
- Idempotency: `requestId` is unique per player; replays return cached
  results without re-execution.
- Input size: cap each frame at 16 KB; close socket on violation.

## 8. What stays the same

- All `lib/events/*/action.server.ts` handlers — untouched.
- All `lib/modules/*` repositories, combat logic, mining curves.
- REST/server-function entry points keep working; WS is an additional
  transport, not a replacement. Slow paths (leaderboards, history pages)
  stay on server functions.

## 9. Out of scope (v1)

- Spectator / replay UI.
- Cross-shard sharding (single-process authoritative writer is fine for now).
- Horizontal scaling of the WS layer (Redis pub/sub bridge is v2).
- Any blockchain bridge.

## 10. Build phases

1. **Phase A — Transport skeleton.** `gateway.ts`, `session.ts`,
   `heartbeat.ts`, `protocol.ts`. Echoes intents back without executing.
2. **Phase B — Commit loop.** `intent-queue.ts`, `tick.ts`,
   `idempotency.ts`, `dispatch.ts` wired to two safe events (e.g.
   `login-player`, `claim-username`).
3. **Phase C — Full dispatch.** Wire all entries in
   `lib/events/dispatch.ts`; add `event-log` persistence and replay.
4. **Phase D — Broadcast channels.** `broadcaster.ts` + client subscribe
   to player/room/global scopes; reconnect-with-tick replay.
5. **Phase E — Hardening.** Rate limits, frame-size caps, structured
   error codes, load test, document client SDK in
   `src/content/websocket-client-guide.md`.

## 11. Open questions for review

## 11. Resolved decisions

- **REST stays untouched.** WS is a new, parallel transport. We do not
  modify existing server functions; the original REST surface remains the
  fallback / source of truth.
- **`event-log` retention: 30 days.** A TTL index on `createdAt` prunes
  older rows automatically.
- **Heartbeat: fixed 30 s.** Ping/pong every 30 s, evict on 2 missed
  pongs. No adaptive logic in v1.
- **Location: `server/aetheria-smart-contract/`.** New standalone folder
  (sibling of `server/worker/`), not attached to the TanStack HTTP server.
