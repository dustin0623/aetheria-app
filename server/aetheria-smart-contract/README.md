# Aetheria Smart Contract (WebSocket)

Off-chain reimagining of the TerraCore Hive smart contract. Instead of
streaming Hive L1 blocks, this process accepts player intents over
WebSockets, orders them through a single global commit loop, and writes
to MongoDB via the existing `lib/events/*/action.server.ts` handlers.

REST / TanStack server functions remain the source of truth — this
process is **purely additive**.

## Layout (mirrors `reference/TerraCore-Smart-Contract/services/smart-contract/`)

```text
server/aetheria-smart-contract/
  index.ts          # entry point   (mirrors services/app.js)
  context.ts        # shared state  (mirrors services/context.js + smart-contract/context.js)
  lib/
    gateway.ts      # WS upgrade + Supabase cookie auth   (replaces L1 stream)
    handlers.ts     # frame -> intent routing             (mirrors lib/handlers.js)
    queue.ts        # FIFO + global commit loop           (mirrors lib/queue.js)
    tick.ts         # monotonic tick + RNG seed builder   (replaces blockId@trxId)
    protocol.ts     # zod schemas for every frame
    heartbeat.ts    # fixed 30 s ping/pong, evict on miss
    broadcaster.ts  # player / room / global fan-out      (mirrors webhooks role)
    registration.ts # thin wrapper -> login-player / claim-username
    combat.ts       # thin wrapper -> hunt-boss / raid-player        (mirrors lib/combat.js)
    quests.ts       # thin wrapper -> start-quest / collect-quest    (mirrors lib/quests.js)
    claims.ts       # thin wrapper -> claim-rewards / withdraw       (mirrors lib/claims.js)
    webhooks.ts     # Discord fan-out (re-exports from existing modules)
```

## Run

```bash
bun run server/aetheria-smart-contract/index.ts
```

Required env: `MONGODB_URI`, `JWT_SECRET`, `SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY`, `WS_PORT` (default `8787`).

## Status

Phase A scaffold only. Files contain typed stubs and TODOs that delegate
to `lib/events/dispatch.ts`. See
`src/content/websocket-smart-contract-plan.md` for the full plan.