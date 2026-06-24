# Mareth — Kingdoms of the Abyss
## Step-by-Step Implementation Plan (Full Spec)

> **Spin-off of TerraCore** — same mechanics, formulas, and drop rates. Only the fiction and the backend stack change.
>
> **Stack:** TanStack Start • React • TypeScript • TailwindCSS • shadcn/ui • **MongoDB + Mongoose** • **Solana** (SPL token `PEARL` + Metaplex NFTs/cNFTs, treasury-custodied) • Vitest.
>
> **Execution model:** *No player-signed Anchor instructions for gameplay, and no on-chain transfer for claims either.* Every in-game action (claim, raid, upgrade, hunt, quest, chest, equip, salvage, forge, stake, list/buy) runs as a **TanStack `createServerFn`** that mutates MongoDB only. **$PEARL lives in two places:** an off-chain in-game balance (`players.pearl`, formerly `scrap`) used for every game sink, and an on-chain SPL token in the treasury wallet that only moves on **deposit** (player → treasury, wallet-signed) or **withdraw** (treasury → player, treasury-signed SPL `transfer`). Mining accrues into `players.unclaimedPearl`; **claiming sweeps `unclaimedPearl` → `pearl` in Mongo with zero blockchain calls.** Events keep their kebab-case names (e.g. `claim-pearl`) but are dispatched **directly from server functions** instead of from an on-chain stream.
>
> **Architecture:** Strictly follows `lovable-architecture.md` — Events as use-cases, framework-agnostic business layer, no service layer.

---

## Theme → Stat Translation

All TerraCore code, formulas, drop rates, and DB shapes are reused 1:1; only field names and lore change.

| TerraCore | Mareth |
|---|---|
| $SCRAP | **$PEARL** |
| $FLUX | **$BIOLUMEN** *(in-game DB currency only — NOT an SPL token)* |
| Engineering | **Husbandry** |
| Damage | **Strength** |
| Defense | **Shell** |
| Health | **Vitality** |
| Luck | **Fortune** |
| Crit | **Strike** |
| Dodge | **Current** |
| Stash | **Reef Vault** |
| `hiveEngineStake` | `pearlStake` (staked PEARL) |
| Favor | **Depth Blessing** |
| Planets | **Trenches** (Tidewreck, Lumengrove, Maelstrom, Voidshelf, Cradle, Sunspire) |
| Boss fight | **Abyssal Hunt** |
| Crate | **Sealed Chest** |
| Relics | **Shards** |
| Item slots: avatar / armor / weapon / special / ship | **Avatar / Coral Armor / Trident / Totem / Mount** |
| Hive L1 + Hive Engine | **TanStack server functions + Mongo** for gameplay; **Solana SPL transfers** (treasury-signed) for PEARL mint/burn/payout only |

**Internal field naming rule:** keep TerraCore's exact MongoDB field names (`damage`, `defense`, `engineering`, `luck`, `crit`, `dodge`, `favor`, `hiveEngineStake`) so all ported formulas drop in unchanged. **Two exceptions** for the in-game currency, to keep deposit / claim / withdraw / upgrade flows unambiguous:
- `players.pearl` — the in-game $PEARL balance (replaces TerraCore's `scrap`). Credited by deposits and by claims; debited by every game sink (upgrades, chests, quest starts, hunts, staking, market buys) and by withdrawals.
- `players.unclaimedPearl` — accrued-but-not-yet-claimed mining yield. The only thing `claim-pearl` moves into `pearl`. Capped by Reef Vault size.

Only the **UI labels** are themed elsewhere. This avoids subtle bugs from renamed keys in the formulas below, while making it impossible to confuse the on-chain treasury balance with the player's in-game spendable PEARL.

---

# Tech & Chain Mapping (Hive → Solana)

| TerraCore | Mareth |
|---|---|
| Hive custom JSON `terracore_register` | *(removed — login is wallet-signature + token-gate, no on-chain register)* |
| Hive custom JSON `terracore_battle` | Server function `raid-player` (Mongo-only state change) |
| Hive custom JSON `terracore_claim` | Server function `claim-pearl` → **Mongo-only**: moves `players.unclaimedPearl` → `players.pearl`. No SPL call. |
| Hive Engine `tokens transfer` to `null` | *No on-chain burn for gameplay sinks.* Sinks (upgrades, chest buys, quest starts, hunts) just **debit `players.pearl`** in Mongo. Treasury only moves SPL on deposits (in) and withdrawals (out). |
| Hive Engine token issue | Treasury-signed SPL `transfer` from the pre-funded treasury wallet (withdrawals, leaderboard payouts). **Never `mintTo`** — treasury has no mint authority under the pump.fun model. |
| `hive.api.streamBlock` + `sscjs.stream` | *(no game stream)* — only a **deposit watcher** on `GAME_TREASURY_ADDRESS` via Helius webhook to credit incoming PEARL/SOL |
| RNG seed `blockId + '@' + trxId` | RNG seed `requestId + '@' + serverTimestamp + '@' + nonce` (server-generated, persisted in the action log for replay/audit) |
| NFTs in MongoDB `items` collection | Mongo `items` collection of record; Metaplex NFTs / Bubblegum cNFTs minted server-side by the treasury — never as part of a user-signed tx |

---

# Folder Structure (per `lovable-architecture.md`)

```
/src
├── routes
│   ├── __root.tsx
│   ├── index.tsx
│   ├── game/{dashboard,reef,raid,abyss,codex,quests,market,leaderboard}.tsx
│   ├── auth/login.functions.ts            # → event login-player
│   ├── auth/claim-username.functions.ts   # → event claim-username
│   ├── wallet/deposit.functions.ts        # confirm/credit a player-signed deposit tx
│   ├── wallet/withdraw.functions.ts       # → event withdraw (treasury signs the payout)
│   ├── game/claim.functions.ts            # → event claim-pearl
│   ├── game/raid.functions.ts             # → event raid-player
│   ├── game/upgrade.functions.ts          # → event upgrade-stat
│   ├── game/hunt.functions.ts             # → event abyssal-hunt
│   ├── game/buy-chest.functions.ts        # → event buy-chest
│   ├── game/open-chest.functions.ts       # → event open-chest
│   ├── game/equip.functions.ts            # → event equip-item / unequip-item
│   ├── game/salvage.functions.ts          # → event salvage-item
│   ├── game/forge.functions.ts            # → event forge-item
│   ├── game/stake.functions.ts            # → event stake-pearl / unstake-pearl
│   ├── game/quest.functions.ts            # → events start-quest / collect-quest
│   ├── game/market.functions.ts           # → events list-item / delist-item / buy-item
│   └── api/public/webhooks/helius.ts      # ONLY for deposit-watcher on treasury wallet
├── components
├── hooks
└── providers (wallet adapter, query client)

/lib
├── config
│   ├── config.ts            # only place that reads process.env
│   └── database.ts          # cached Mongoose connection
├── modules
│   ├── players              { model, repository, logic, types, test }
│   ├── items                { model, repository, logic, types, test }
│   ├── crates               { model, repository, logic, types, test }
│   ├── consumables          { model, repository, logic, types, test }
│   ├── shards               { model, repository, logic, types, test }   # ex-relics
│   ├── quests               { model, repository, logic, types, test }
│   ├── battle-logs          { model, repository, types }
│   ├── transactions         { model, repository, types }
│   ├── price-feed           { model, repository, types }
│   ├── stats                { model, repository, types }
│   ├── tokens               { repository (SPL), logic }
│   ├── nft                  { repository (Metaplex / Bubblegum), logic }
│   ├── rng                  { logic.ts: createSeed, rollDice, adjustedRoll }
│   └── mining               { logic.ts: computeMineRate, computeAccruedPearl, computeDecayMultiplier }
│                            # accrual goes into players.unclaimedPearl; claim sweeps it into players.pearl
└── events
    ├── login-player
    ├── claim-username
    ├── credit-deposit
    ├── withdraw / compensate-withdraw
    ├── revoke-access / restore-access
    ├── claim-pearl
    ├── raid-player
    ├── upgrade-stat            # husbandry | tide-strength | shell-armor
    ├── contribute-depth        # ex-favor
    ├── abyssal-hunt
    ├── buy-chest
    ├── open-chest
    ├── equip-item
    ├── unequip-item
    ├── salvage-item
    ├── forge-item
    ├── stake-pearl / unstake-pearl
    ├── list-item / delist-item / buy-item
    ├── use-ward / use-focus
    ├── start-quest / collect-quest
    └── distribute-leaderboard-rewards

/server
├── worker
│   ├── index.ts                # Solana stream + queue processor (mirror of services/app.js)
│   ├── jobs
│   │   ├── process-tx.ts
│   │   ├── lb-rewards.ts       # every 15 min
│   │   ├── price-oracle.ts     # every 5 min (Jupiter)
│   │   └── (no biolumen DEX job — BIOLUMEN is DB-only)
│   └── scheduler.ts
└── api
    └── index.ts                # webhooks (Helius), realtime
```

---

# Phased Roadmap

## Phase 0 — Foundations (Week 1) ✅ **COMPLETED**

1. ✅ Scaffolded per the folder structure above (`/lib/config`, `/lib/modules`, `/lib/events`, `/server/worker`, `/server/api`).
2. ✅ Installed: `@solana/web3.js`, `@solana/spl-token`, `@solana/wallet-adapter-react`, `mongoose`, `seedrandom`, `vitest`, `tsx`, `@types/seedrandom`.
   - **Deferred to Phase 7 (NFTs):** `@metaplex-foundation/mpl-token-metadata`, `@metaplex-foundation/mpl-bubblegum` — not needed until NFT mint flows land, and the Metaplex SDKs are heavy.
3. ⏳ **Lovable Cloud secrets — pending Cloud enablement.** Code reads them via `lib/config/config.ts` (the only file allowed to touch `process.env`). When Cloud is enabled, add:
   - `MONGO_URI`
   - `SOLANA_RPC_URL`, `SOLANA_WS_URL`, `HELIUS_API_KEY`
   - `PEARL_MINT`, `MERKLE_TREE_ADDRESS`
   - `TOKEN_CONTRACT_ADDRESS` — gate-token mint, ≥ 1000 required
   - `GAME_TREASURY_ADDRESS`, `GAME_TREASURY_PRIVATE_KEY`
   - `LEADERBOARD_TREASURY_ADDRESS`, `LEADERBOARD_TREASURY_PRIVATE_KEY`
4. ✅ `vitest.config.ts` added with `@/` and `@lib/` path aliases. Sanity tests cover `lib/modules/rng` (5 tests) and `lib/modules/mining` (6 tests) — all green.

**Files created:**
- `lib/config/config.ts`, `lib/config/database.ts`
- `lib/modules/rng/logic.ts` + `logic.test.ts`
- `lib/modules/mining/logic.ts` + `logic.test.ts`
- `lib/modules/README.md`, `lib/events/README.md`
- `server/worker/index.ts`, `server/api/index.ts`
- `vitest.config.ts`
- `tsconfig.json` updated to include `lib/**` and `server/**` with `@lib/*` alias
- `package.json` scripts added: `server:worker`, `server:api`, `test`, `test:watch`

**Deliverable:** ✅ Repo with `dev`, `server:worker`, `server:api`, `test` scripts that all start clean. Sanity tests pass (11/11).



---

## Phase 1 — Wallet Login, Token Gate & Deposits/Withdrawals (Week 2) ✅ **LOGIN LIVE on the Worker**

> Access is gated purely by holding **≥ 1000** units of the gate mint. On first login the player picks a **unique username**, and a player document is created on the fly. If their gate-token balance later drops below 1000, access is revoked.

> **Worker-native sign-in (current build).** Real Solana login now runs entirely on the Cloudflare Workers SSR runtime — no standalone API or Mongo required to authenticate:
> - **Signature** — `issueChallenge` mints a server nonce + 5-minute expiry; `loginPlayer` verifies the wallet's ed25519 signature with `tweetnacl` (`lib/modules/auth/signature.ts`).
> - **Token gate** — `lib/modules/auth/gate-check-rpc.server.ts` checks the on-chain balance via raw Solana JSON-RPC over `fetch` (NOT `@solana/web3.js`, which can't bundle for workerd). Set `GATE_TOKEN_MINT` (+ optional `GATE_TOKEN_MINIMUM`, `SOLANA_RPC_URL`) to enforce; with no mint configured the gate is open to any verified wallet so sign-in works before $PEARL is deployed.
> - **Session** — `lib/modules/auth/session-token.server.ts` issues an HS256 JWT via Web Crypto (`crypto.subtle`), signed with `SESSION_SECRET` (deterministic dev fallback for preview).
> - **Persistence** — with no Worker-side Mongo, the chosen username + progress live in the client data layer keyed by wallet (`mareth.knownUsers`/`source.ts`); the server remains the source of truth for *identity* (signature) and *access* (gate). The legacy mongoose pipeline in `login-player/action.server.ts` is retained for the standalone Node API runtime.

### What shipped

**Modules (`lib/modules/`):**
- `players/` — `model.server.ts` (Mongoose schema with unique `wallet` + `usernameLower` indexes), `repository.server.ts` (find / create / debit / credit / revoke / sweep helpers), `types.ts` (DTOs).
- `auth/signature.ts` — SIWS challenge builder + ed25519 signature verification via `tweetnacl` + `bs58` (covered by unit tests).
- `auth/session.server.ts` — HS256 JWT issuance / verification keyed off `SESSION_SECRET`.
- `auth/gate-check.server.ts` — Sums all SPL Token + Token-2022 accounts the wallet owns for `TOKEN_CONTRACT_ADDRESS`, 60s in-memory cache.
- `treasury/repository.server.ts` — The **only** file allowed to load `GAME_TREASURY_PRIVATE_KEY`. Accepts either base58 or Solana CLI JSON-array keypair format. Exposes `sendPearlFromTreasury` (SPL transfer with ATA bootstrap) and `sendSolFromTreasury`.
- `withdrawals/` — Pending → sent / failed / refunded state machine with `(wallet, nonce)` unique index for idempotency, plus a rate-limit query.
- `deposits/model.server.ts` — Unique-by-signature ledger so the webhook is idempotent.

**Events (`lib/events/`):** `login-player`, `claim-username`, `credit-deposit`, `withdraw`, `compensate-withdraw`, `revoke-access`, `restore-access`. Every event is the only thing a server function or worker is allowed to call (per `lovable-architecture.md`).

**Server functions (`src/routes/`):**
- `auth/login.functions.ts` — `issueChallenge` (server-generated nonce + 5-minute expiry) and `loginPlayer` (verify → gate-check → either issue JWT or respond `USERNAME_REQUIRED`).
- `auth/claim-username.functions.ts` — Re-verifies signature + gate, validates `^[a-zA-Z0-9_]{3,20}$`, creates the player doc, returns JWT.
- `wallet/withdraw.functions.ts` — Bearer-token auth, re-checks gate, then runs the `withdraw` event (debit first, then treasury-signed transfer, refund on failure).
- `api/public/webhooks/helius.ts` — Helius enhanced-webhook handler on `GAME_TREASURY_ADDRESS`. Authenticates with `HELIUS_WEBHOOK_SECRET`, fans out PEARL/SOL inbound transfers into `credit-deposit`.

**Worker (`server/worker/`):**
- `jobs/gate-sweep.ts` + `index.ts` — Every 10 minutes, re-checks recently active wallets and flips `accessRevoked` on/off.

**Client (`src/`):**
- `providers/wallet-provider.tsx` — `@solana/wallet-adapter-react` with Phantom + Solflare adapters and the wallet-modal UI.
- `providers/auth-provider.tsx` — React context that persists the JWT + profile in `localStorage`.
- `routes/__root.tsx` — Wraps the app in `<SolanaWalletProvider><AuthProvider>...`.
- `routes/login.tsx` — Real wallet flow: connect → `signMessage(challenge)` → `loginPlayer` → either route to `/dashboard` or prompt for a username. Surfaces gate-insufficient errors with the held vs required amounts.
- `lib/siws.ts` — Client-safe copy of the challenge-message builder.

**New deps:** `bs58`, `tweetnacl`, `jsonwebtoken`, `zod`, `@solana/wallet-adapter-base/-phantom/-solflare/-react-ui`.

**Tests:** `lib/modules/auth/signature.test.ts` (3 tests) — round-trips a valid SIWS signature, rejects mismatched keypairs, validates nonce shape. All Phase 0 + Phase 1 tests green (14/14).

### Pending — required to flip Phase 1 on

Lovable Cloud is not enabled yet, so the secrets below still need to be added before login / withdraw / webhook will work in production. The code reads every one of them through `lib/config/config.ts`.

| Secret | Source |
|---|---|
| `MONGO_URI` | MongoDB Atlas connection string |
| `SESSION_SECRET` | Generated 64-char random string |
| `TOKEN_CONTRACT_ADDRESS` | SPL mint of the gate token (≥ 1000 required) |
| `PEARL_MINT` | SPL mint of $PEARL |
| `GAME_TREASURY_ADDRESS` | Base58 pubkey of the game treasury wallet |
| `GAME_TREASURY_PRIVATE_KEY` | Base58 secret or Solana CLI JSON-array keypair |
| `LEADERBOARD_TREASURY_ADDRESS` / `_PRIVATE_KEY` | Separate wallet for leaderboard rewards (consumed in Phase 12) |
| `HELIUS_API_KEY` / `HELIUS_WEBHOOK_SECRET` | For the deposit-watcher webhook |
| `SOLANA_RPC_URL` *(optional)* | Defaults to `api.mainnet-beta.solana.com` |

### Known constraints to revisit

- **Mongoose on Cloudflare Workers.** The current TanStack server-function runtime is Cloudflare Workers (no raw TCP). Mongoose connects fine when the API runtime is hosted on Node (`bun run server:api` on a VPS, the standalone API runtime in `server/api/`). For server-function-driven endpoints we'll either migrate writes behind `server:api` or swap repositories to the MongoDB Atlas Data API in a follow-up.
- **Helius webhook URL.** Once secrets are live, register the enhanced webhook on Helius pointing at `https://<published-host>/api/public/webhooks/helius` with the `authorization` header set to `HELIUS_WEBHOOK_SECRET`.



---

## Phase 2 — Tokens: $PEARL & $BIOLUMEN (Week 3) ✅ **CODE COMPLETE — pumpfun-funded model**

| Token | Type | Decimals | Mint authority | Role |
|---|---|---|---|---|
| **PEARL** | SPL token (Solana, created on **pump.fun**) | 6 | **External (pump.fun)** — game treasury is a plain holder, never the mint authority | Mined, spent on upgrades/chests/quests/staking |
| **BIOLUMEN** | **In-game DB field only** (no SPL mint) | — | n/a | Spent on Abyssal Hunts; produced only by salvaging items. Lives entirely in `players.biolumen`. |

**Funding model:** the PEARL mint is created on pump.fun and the entire
game-side supply is pre-funded by transferring tokens into `GAME_TREASURY_ADDRESS`.
We never call `mintTo` — the treasury can only ever transfer or burn what it
already holds. Deposits flow player → treasury (credited as `+pearl` in Mongo);
withdrawals flow treasury → player; **Depth Blessing donations flow player →
treasury on-chain and stay there** (not refundable, not withdrawable, credited
as `+favor` only). Off-chain sinks (upgrades / chests / quest starts) just
debit `players.pearl` in Mongo; the treasury's on-chain balance is untouched
by them. When the treasury runs low on withdrawable PEARL, the team re-funds
it by transferring more PEARL in.

**Sinks (TerraCore parity):**
- Husbandry / Strength / Shell upgrades — debit `players.pearl` in Mongo
- Buying Sealed Chests — debit `players.pearl` in Mongo
- Starting quests — debit `players.pearl` in Mongo
- **Depth Blessing (1 PEARL = 1 Favor) — wallet-signed SPL `transfer` to `GAME_TREASURY_ADDRESS` (the only player-signed gameplay sink)**
- Abyssal Hunts — debit `players.biolumen` in Mongo

### Delivered

- **`lib/modules/tokens/token.repository.server.ts`** — sole SPL touchpoint for $PEARL. Exposes `transferPearl`, `burnPearlFromTreasury`, `ensurePearlAta`, `getTreasuryPearlBalance`, plus a pure `toRawAmount(uiAmount, decimals)` helper that scales via `Math.round` to avoid 6-decimal float drift. **`mintPearlTo` was removed** — the pump.fun model means the treasury has no mint authority. Withdrawals fail closed when `getTreasuryPearlBalance()` reports less than the requested payout.
- **`lib/modules/tokens/biolumen.repository.server.ts`** — sole BIOLUMEN touchpoint. `getBiolumen`, `creditBiolumen` (salvage), `debitBiolumen` (Abyssal Hunt start). `debitBiolumen` is an atomic `findOneAndUpdate({ wallet, biolumen: { $gte: amount } }, $inc: -amount)` so concurrent hunt-starts can't push the balance negative; returns `null` when insufficient.
- **`lib/modules/tokens/token.repository.test.ts`** — 3 tests covering decimal scaling, float-drift rounding, and invalid-amount rejection. Full suite 17/17 green.

**Architectural invariant:** no other module imports `@solana/spl-token` burn/transfer instructions for PEARL, and no other module mutates `players.biolumen`. Phase 3+ flows (claim payout, upgrade burns, salvage credits, hunt costs) MUST go through these repositories.

### Worker SSR vs standalone API split (new)

The Cloudflare Workers SSR/Nitro target cannot bundle `@solana/spl-token`,
`@solana/web3.js` (via `rpc-websockets` — no worker/workerd export
conditions), or `mongoose` (raw TCP). The build is kept green by:

- A Vite plugin (`vite.config.ts → solanaServerStub`) that aliases the four
  `@solana/wallet-adapter-*`, `@solana/web3.js`, `@solana/spl-token`, and
  `rpc-websockets` to `src/lib/solana-ssr-stub.ts` for every non-client
  environment. The client bundle keeps the real packages.
- `src/providers/wallet-provider.tsx` loads the wallet adapter via
  `React.lazy` behind a `typeof window` guard and resolves the modules
  through an opaque `new Function("s","return import(s)")` so bundlers cannot
  see the specifiers.
- The route-level `loginPlayer`, `claimUsername`, `withdraw` server fns and
  the `/api/public/webhooks/helius` route are thin shims that return a typed
  `use-standalone-api` status. The real pipelines (DB writes + treasury
  signing) run on the standalone API runtime under `server/api/`. The
  client will point those calls at the API host once it's deployed.

### Pending — required to flip Phase 2 on

- `PEARL_MINT` secret (SPL mint address of the pump.fun PEARL token). Without it `transferPearl` / `burnPearlFromTreasury` / `getTreasuryPearlBalance` throw at first call. The repository fails closed, so the rest of the app keeps running.
- Initial treasury funding: transfer the game-side PEARL supply into `GAME_TREASURY_ADDRESS` via pump.fun.

---

## Phase 3 — Mining & Claiming (Week 4)

### Mine Rate (rebalanced for Mareth — level 1 Husbandry = **8 PEARL/day**)

```ts
const ENG_SOFTCAP = 333;
const ENG_SOFTCAP_RATE = 0.5;

export function computeMineRate(husbandryLevel: number, lastUpgradeTime?: number) {
  const effective = husbandryLevel > ENG_SOFTCAP
    ? ENG_SOFTCAP + (husbandryLevel - ENG_SOFTCAP) * ENG_SOFTCAP_RATE
    : husbandryLevel;
  // Calibrated so Husbandry=1 yields exactly 8 PEARL/day:
  //   (1+1)² / 43200 * 86400 = 8
  const nextUpgradeCost   = Math.pow(effective + 1, 2);
  const timeToNextUpgrade = 12 * 60 * 60; // 12h, seconds (was 48h in TerraCore)
  const baseRate          = nextUpgradeCost / timeToNextUpgrade; // PEARL / sec
  return baseRate * computeDecayMultiplier(lastUpgradeTime);
}

// Mareth decay: 24h grace, then linear decay to the 0.25 floor over the next 2 days.
// Day ≤1 → 1.00 · Day 2 → 0.625 · Day ≥3 → 0.25 (floor).
export function computeDecayMultiplier(lastUpgradeTime?: number) {
  if (lastUpgradeTime == null) return 1.0;
  const daysSince = Math.max(0, (Date.now() - lastUpgradeTime) / 86_400_000);
  if (daysSince <= 1) return 1.0;
  if (daysSince >= 3) return 0.25;
  // Linear: 1.0 at day 1 → 0.25 at day 3 (slope = -0.375/day over the 2-day window).
  return 1.0 - ((daysSince - 1) / 2) * 0.75;
}

export function computeAccruedPearl(user) {
  const mineRate       = computeMineRate(user.stats?.engineering || 0, user.last_upgrade_time);
  const vaultSize      = (user.hiveEngineStake || 0) + 1;  // Reef Vault cap
  const secondsElapsed = Math.max((Date.now() - (user.cooldown || Date.now())) / 1000, 0);
  const accumulated    = (user.unclaimedPearl || 0) + mineRate * secondsElapsed;
  return Math.min(accumulated, vaultSize);
}
```

> **`pearl` vs `unclaimedPearl`** — `unclaimedPearl` is the live mining buffer (capped at the Reef Vault size). `pearl` is the spendable in-game balance. Mining never touches `pearl`; sinks (upgrade, chest, quest, hunt, stake, market buy) never touch `unclaimedPearl`. A `claim-pearl` call is the only bridge between them.

**Decay reset triggers** (sink actions): `start-quest`, `abyssal-hunt`, `upgrade-stat`, `forge-item`, `buy-chest`. **NOT** raid or claim.

### Claims

```ts
export function computeCurrentClaims(user) {
  const stored        = user.claims || 0;
  const minutesSince  = Math.floor((Date.now() - (user.lastclaim || 0)) / 60_000);
  const regenAmount   = Math.floor(minutesSince / 30); // +1 every 30 minutes
  return Math.min(stored + regenAmount, 5); // max 5
}
```

**Event `claim-pearl/action.ts`** — invoked from `game/claim.functions.ts`. **No SPL / blockchain call.** Pure Mongo state transition:
1. Re-check gate token + load player.
2. Compute `owed = computeAccruedPearl(user)`; reject if `owed <= 0` or no claim charges available.
3. Single atomic `findOneAndUpdate` with version guard:
   `{ $inc: { pearl: +owed, claims: -1 }, $set: { unclaimedPearl: 0, cooldown: now, lastclaim: newLastclaim } }`.
4. Persist `{ requestId, owed, status: "ok" }` to the `claims` log for audit. No compensating path is needed — the update is a single atomic write that never leaves Mongo.

> Players cash `pearl` out to the on-chain SPL token via the **`withdraw`** event (Phase 1), which is the *only* event that signs a treasury → player SPL `transfer`. Conversely, the **`credit-deposit`** webhook is the *only* path that turns an incoming on-chain SPL transfer into `+pearl` in Mongo.

---

## Phase 4 — Stat Upgrades (Week 5) ✅ **CODE COMPLETE**

**Event `upgrade-stat` (server function `game/upgrade.functions.ts`):** validates the player has enough in-game `pearl` (the spendable balance, *not* `unclaimedPearl` — unclaimed mining yield cannot be spent until claimed), computes cost via the formulas below, atomically `$inc` deducts `pearl` and bumps the stat in a single Mongo update with a version guard, sets `last_upgrade_time`. No on-chain call — PEARL never leaves Mongo for an upgrade.

**Cost formulas (verbatim from `upgrades.js`):**

| Stat | Cost formula | Increment per upgrade |
|---|---|---|
| Husbandry (engineering) | `cost = engineering²` | `engineering += 1` |
| Strength (damage) | `cost = (damage / 10)²` | `damage += 10` |
| Shell (defense) | `cost = (defense / 10)²` | `defense += 10` |
| Depth Blessing (favor) | `cost = qty` PEARL (any positive integer) | `favor += qty` (1:1, no formula) |

> **Depth Blessing is the one stat upgrade that is NOT paid from `players.pearl`.** It is a **wallet-signed on-chain donation** to the game treasury — the player signs an SPL `transfer` of `qty` PEARL from their own wallet directly to `GAME_TREASURY_ADDRESS`, and the server credits `+qty favor` once the transfer is confirmed. The PEARL stays in the treasury permanently (not creditable as `pearl`, not refundable, never withdrawable by the player). This is the only player-signed gameplay transaction in the entire game; every other sink debits the off-chain `players.pearl` balance.
>
> **Flow** (mirrors the `credit-deposit` webhook pipeline, but with a `purpose: "depth-blessing"` memo so the watcher routes it differently):
> 1. Client builds an SPL `transfer` (player wallet → `GAME_TREASURY_ADDRESS`) with a memo `depth-blessing:<requestId>:<qty>` and asks the wallet adapter to sign + send.
> 2. Helius webhook on the treasury sees the inbound transfer, parses the memo, and dispatches event `contribute-depth` with `{ wallet, qty, signature, requestId }`.
> 3. `contribute-depth/action.server.ts` does a single atomic `findOneAndUpdate({ wallet }, { $inc: { favor: qty, experience: qty } })`, dedup'd on `signature` via the `hashes` collection. **No `pearl` debit** — the PEARL is already gone from the player's wallet on-chain.
> 4. If the memo is missing/malformed, the watcher falls back to crediting the transfer as a normal `+pearl` deposit (`credit-deposit`) so funds are never stranded.

**Reference cost tables** (must match):

| Husbandry (current) | Cost |
|---|---|
| 1 | 1 |
| 5 | 25 |
| 10 | 100 |
| 20 | 400 |
| 50 | 2,500 |
| 100 | 10,000 |
| 333 | 110,889 |

| Strength / Shell (current, stored ×10) | Cost |
|---|---|
| 10 | 1 |
| 20 | 4 |
| 50 | 25 |
| 100 | 100 |
| 200 | 400 |

Every upgrade sets `last_upgrade_time = Date.now()` (resets mining decay) and grants `experience += cost`.

### Delivered

- **`lib/modules/upgrades/logic.ts`** — pure `quoteUpgrade(stat, current, qty?)` returning `{ cost, increment, statField }` for `husbandry | tide-strength | shell-armor | depth-blessing`. Verbatim TerraCore formulas; no DB.
- **`lib/modules/upgrades/logic.test.ts`** — 15 tests covering every reference cost table row above plus depth-blessing 1:1 + sub-1 quantity flooring.
- **`lib/events/upgrade-stat/action.server.ts`** — gate-revoked / unknown-player / insufficient-balance checks, then a single atomic `PlayerModel.findOneAndUpdate({ wallet, pearl: { $gte: cost } }, { $inc: { pearl: -cost, experience: cost, [statField]: increment }, $set: { last_upgrade_time: now } })`. The `pearl >= cost` guard makes concurrent upgrades safe — losers see `insufficient-balance` without any compensating write. **Never reads or writes `unclaimedPearl`**; players must claim first to spend.
- **`src/routes/game/upgrade.functions.ts`** — typed Zod-validated server-function shim. Returns `use-standalone-api` from the Worker; the real `dispatch("upgrade-stat", …)` pipeline runs on the standalone API runtime, matching the Phase 1 withdraw shim.

**Tests:** 15/15 green; full suite 32/32.

---

## Phase 5 — Server-Function Event Dispatcher (Week 6) ✅ **CODE COMPLETE**

There is **no Solana stream / log poller / Anchor discriminator router**. Players never sign gameplay instructions, so there is nothing on-chain to watch except the treasury deposit address.

`server/worker/index.ts` runs only:
- **Deposit watcher** — Helius webhook (or polling fallback) on `GAME_TREASURY_ADDRESS`; for each inbound SPL/SOL transfer, dispatch `credit-deposit` (dedup on `signature` via `hashes` collection).
- **Scheduled jobs** — `lb-rewards` (15 min), `gate-sweep` (10 min), `price-oracle` (5 min).
- **Heartbeat** — if no scheduler tick for 60s, `process.exit(1)` so the host restarts.

**Server function → event dispatch (canonical):** every server function ends by calling `dispatch(eventName, payload)` against `lib/events/<event>/action.ts`. Naming is identical to the TerraCore on-chain mapping so all ported logic keeps its event name:

| Server function | Event | On-chain side effect |
|---|---|---|
| `claim.functions.ts` | `claim-pearl` | **none** — Mongo `$inc pearl`, zero `unclaimedPearl` |
| `raid.functions.ts` | `raid-player` | none (Mongo bulkWrite only) |
| `upgrade.functions.ts` | `upgrade-stat` | none |
| `hunt.functions.ts` | `abyssal-hunt` | none (BIOLUMEN debit + cNFT mint when chest drops) |
| `buy-chest.functions.ts` | `buy-chest` | none (debit `pearl`, optionally mint cNFT) |
| `open-chest.functions.ts` | `open-chest` | Metaplex NFT mint to player (treasury-signed) |
| `equip.functions.ts` | `equip-item` / `unequip-item` | none |
| `salvage.functions.ts` | `salvage-item` | none (BIOLUMEN credit only) |
| `forge.functions.ts` | `forge-item` | NFT burn/mint via treasury |
| `stake.functions.ts` | `stake-pearl` / `unstake-pearl` | none (Mongo `pearl` ↔ `hiveEngineStake`; no PDA escrow) |
| `market.functions.ts` | `list-item` / `delist-item` / `buy-item` | none (Mongo escrow; NFT custody stays with treasury until buy) |
| `quest.functions.ts` | `start-quest` / `collect-quest` | none for start; **`collect-quest` credits `pearl` in Mongo + cNFT mints on reward (no SPL transfer)** |
| `withdraw.functions.ts` | `withdraw` | **Treasury SPL `transfer` → player** (only event that moves PEARL on-chain outbound) |
| webhook → `credit-deposit` | `credit-deposit` | none on-chain itself; credits `+pearl` in Mongo for a confirmed inbound SPL transfer |

**Idempotency:** every server-function call accepts a client-supplied `requestId` (UUID). The event handler does `findOneAndUpdate({ requestId }, { $setOnInsert: ... }, { upsert: true })` on an `event-log` doc before mutating state, so retries from a flaky network never double-apply.

### Delivered

- **`lib/modules/event-log/model.server.ts`** — Mongoose `event-log` collection with a unique `(requestId, event)` index plus a `(wallet, createdAt)` index for audit queries. Documents store `{ requestId, event, wallet?, status, result }`.
- **`lib/modules/event-log/repository.server.ts`** — `reserveEvent` inserts a placeholder row and uses the duplicate-key error (Mongo code 11000) to detect retries, returning the cached row instead of crashing. `completeEvent` writes the final `status` + `result` after the handler runs.
- **`lib/events/dispatch.ts`** — single `dispatch({ event, requestId, wallet, payload })` entry point with a typed `EventName` registry. Every event handler is lazy-loaded via dynamic `import("./<event>/action.server")` so the dispatcher stays import-cheap for the Cloudflare Worker SSR bundle. Currently registers all Phase 1 events plus `upgrade-stat`; new phases append to the registry. On retry it returns `{ status: "ok", replayed: true, result }` without re-running the handler.
- **`server/worker/scheduler.ts`** — small `startScheduler({ jobs, heartbeatMs })` harness that tracks last-tick time across all jobs and `process.exit(1)`s if no job ticks within `heartbeatMs` (default 60s), matching TerraCore's `services/app.js` restart behaviour.
- **`server/worker/index.ts`** — rewritten to register three scheduler slots: `gate-sweep` (10 min, live), plus `lb-rewards` (15 min) and `price-oracle` (5 min) as no-op placeholders so the harness is exercised end-to-end. Real jobs land in Phase 8 / Phase 12.

**Tests:** 32/32 green (no new tests for the dispatcher itself — its public surface is covered indirectly by the existing event tests and integration smoke-tests will land with the standalone API runtime).

### Notes / follow-ups

- The dispatcher writes to Mongo, so calls originating from a Cloudflare Worker server function still need to be relayed to the standalone API runtime. The `upgrade.functions.ts` and `withdraw.functions.ts` shims already return `use-standalone-api`; the client transport that targets the API host is the next piece of plumbing.
- `claim-pearl`, `raid-player`, `abyssal-hunt`, etc. will be appended to the `REGISTRY` in `lib/events/dispatch.ts` as each phase lands.

---

## Phase 6 — Raids (PvP) (Week 7) ✅ **CODE COMPLETE**

### Attack charges

```ts
export function computeCurrentAttacks(user) {
  const maxAtks = 8;
  const daysSince     = Math.floor((Date.now() - (user.last_upgrade_time || 0)) / 86_400_000);
  const weeksDecay    = Math.floor(daysSince / 5);
  const effectiveMax  = Math.max(1, maxAtks - weeksDecay);
  const minutesSince  = Math.floor((Date.now() - (user.lastregen || 0)) / 60_000);
  const regenAmount   = Math.floor(minutesSince / 30); // +1 every 30 minutes
  return Math.min((user.attacks || 0) + regenAmount, effectiveMax);
}
```

### Combat math (verbatim from `combat.js`)

**Prerequisites (all required to deal damage):**
1. `attacker.attacks > 0`
2. `attacker.stats.damage > target.stats.defense` **OR** attacker has active Focus
3. Target not under 24h new-player shield
4. Target has no active **Ward** (Protection) consumable
5. Target not raided in the last 60 seconds

**Step 1 — Current (dodge) check:** Focus bypasses entirely.
```ts
function checkDodge(target, seed) {
  const rng  = seedrandom(seed + '-dodge');
  const roll = Math.floor(rng() * 100) + 1; // 1..100
  return roll <= target.stats.dodge;          // true = miss
}
```

**Step 2 — Steal-percentage roll:** Strike (crit) raises the floor.
```ts
function rollAttack(attacker, seed) {
  const rng  = seedrandom(seed);
  const roll = rng();
  let steal  = roll * (100 - attacker.stats.crit + 1) + attacker.stats.crit;
  if (steal > 100) steal = 100;
  return steal; // % of target stash to steal
}
```

| Strike | Min % | Max % |
|---|---|---|
| 0 | ~0 | 100 |
| 10 | ~10 | 100 |
| 25 | ~25 | 100 |
| 50 | ~50 | 100 |

**Step 3 — Cap:**
```ts
if (scrapToSteal > targetCurrentScrap) scrapToSteal = targetCurrentScrap;
if (userCurrentScrap + scrapToSteal > staked + 1) {
  scrapToSteal = (staked + 1) - userCurrentScrap;
}
```

**RNG seed (deterministic, server-verifiable):**
```ts
const seed = `${requestId}@${serverTimestamp}@${nonce}`;
```
`requestId` comes from the client call; `serverTimestamp` and `nonce` are generated inside the handler and persisted to `battle_logs` alongside the roll, so any outcome can be replayed and audited from the log.

Atomic Mongo `bulkWrite` for both players' state + insert into `battle_logs`.

### Delivered

- **`lib/modules/combat/logic.ts`** — pure combat math, ported verbatim from TerraCore `combat.js`. Exposes `computeCurrentAttacks` (max 8, +1/30min, -1 max per 5d inactivity, floor 1), `checkDodge`, `rollAttack`, `capSteal`, `checkRaidPrereqs` (all 5 gates), and `resolveRaid` (dodge → roll → cap → balances). Zero DB / Solana imports — fully testable in isolation.
- **`lib/modules/combat/logic.test.ts`** — 20 tests covering charge regen/decay, deterministic dodge/attack rolls, both stash caps, all five prereq rejections (`no-attacks`, `outgunned`, `target-shielded`, `target-warded`, `target-cooldown`), focus bypass, and PEARL conservation across both sides.
- **`lib/modules/battle-logs/model.server.ts`** — append-only Mongoose `battle_logs` collection. Unique index on `requestId` (so a replayed dispatch returns the cached row via event-log dedup instead of double-logging), plus `(attackerWallet, createdAt)` and `(targetWallet, createdAt)` for raid history queries. Stores the full seed + nonce + serverTimestamp alongside both balances pre/post for full replayability.
- **`lib/events/raid-player/action.server.ts`** — settles both players' mining via `computeCurrentPearl`, runs `checkRaidPrereqs`, generates the deterministic seed `${requestId}@${serverTimestamp}@${nonce}`, resolves the raid, then commits both sides in a single atomic `PlayerModel.bulkWrite` (decrement attacker's `attacks` + `consumables.focus` when used, bump target's `lastBattle` for the 60s cooldown). Battle log insert lands after. Typed responses: `ok | unknown-attacker | unknown-target | access-revoked | self-target | rejected{reason}`.
- **`src/routes/game/raid.functions.ts`** — Zod-validated server-function shim returning `use-standalone-api`, matching the Phase 4 upgrade pattern. Real `dispatch("raid-player", …)` runs in `server/api/`.
- **`lib/events/dispatch.ts`** — `EventName` registry extended with `raid-player`; the handler is lazy-loaded so the Cloudflare Worker SSR bundle stays import-cheap.

**Tests:** 20 new + 32 prior = **52/52 green**.

### Notes / follow-ups

- Ward / Focus consumables are read but not yet created — they'll be wired up in Phase 8 (NFTs & Chests) where consumable drops land.
- New-player shield window (`NEW_PLAYER_SHIELD_MS = 24h`) is enforced from `players.registrationTime`, set on first login in `claim-username`.

---

## Phase 7 — Abyssal Hunts (Boss Fights) (Week 8) ✅ **CODE COMPLETE**

**Trench config** (verbatim from `boss.js`; rename planets → trenches):

```ts
const TRENCH_CONFIG = {
  Tidewreck:  { biolumen: 1, rarityThresholds: [950, 985, 995, 1000],     rarityValues: ['uncommon','rare','epic','legendary'], dropThresholds: [900, 1000], dropValues: ['consumable','crate'] },
  Lumengrove: { biolumen: 2, rarityThresholds: [949, 983, 993, 1000],     rarityValues: ['uncommon','rare','epic','legendary'], dropThresholds: [750, 1000], dropValues: ['consumable','crate'] },
  Maelstrom:  { biolumen: 2, rarityThresholds: [948, 982, 992, 1000],     rarityValues: ['uncommon','rare','epic','legendary'], dropThresholds: [750, 1000], dropValues: ['consumable','crate'] },
  Voidshelf:  { biolumen: 2, rarityThresholds: [947.5, 981, 991, 1000],   rarityValues: ['uncommon','rare','epic','legendary'], dropThresholds: [500, 1000], dropValues: ['consumable','crate'] },
  Cradle:     { biolumen: 2, rarityThresholds: [947, 980.5, 990.5, 1000], rarityValues: ['uncommon','rare','epic','legendary'], dropThresholds: [750, 1000], dropValues: ['consumable','crate'] },
  Sunspire:   { biolumen: 2, rarityThresholds: [930, 975, 993, 1000],     rarityValues: ['uncommon','rare','epic','legendary'], dropThresholds: [750, 1000], dropValues: ['consumable','crate'] },
};
```

**Cooldown:** 4h per trench, atomic `findOneAndUpdate` reservation, grants `experience += 100`, resets decay (`last_upgrade_time = now`).

**Hunt resolution:**
```ts
const rng  = seedrandom(seed + '-boss');
const roll = rng() * 100;

if (roll > luck) {
  // MISS → award Shards (ex-relics)
  let luck_mod = luck / 5;
  const minThreshold = 0.1;
  const roll2 = rng() * 100;
  if (trench === 'Tidewreck') luck_mod /= 2;

  let rarity, amount;
  if      (roll2 <= 70) { rarity = 'common';    amount = Math.max((rng() * 1.25 * luck_mod) + 1, minThreshold); }
  else if (roll2 <= 90) { rarity = 'uncommon';  amount = Math.max((rng() * 1.00 * luck_mod) + 1, minThreshold); }
  else if (roll2 <= 98) { rarity = 'rare';      amount = Math.max((rng() * 0.75 * luck_mod) + 1, minThreshold); }
  else if (roll2 <= 99) { rarity = 'epic';      amount = Math.max((rng() * 0.50 * luck_mod) + 1, minThreshold); }
  else                  { rarity = 'legendary'; amount = Math.max(0.1 * luck_mod, minThreshold); }
  amount = parseFloat(amount.toFixed(3));
  // upsert into `shards` collection: { username, type: `${rarity}_shards`, amount }
} else {
  // HIT → mintCrate(...): roll item type + rarity + consumable/crate split
}
```

**Crate vs consumable split (`mintCrate` second roll):**
- `roll  = rng()*1001` → item-rarity bucket (per trench's `rarityThresholds`).
- `roll2 = rng()*1001` → drop bucket (`dropThresholds` → `consumable | crate`).

**Consumable rarity → type table:**
| Rarity | Possible types |
|---|---|
| uncommon | `attack, claim, crit, damage, dodge` |
| rare | `rage, impenetrable, overload, rogue, battle, fury` |
| epic/legendary | `protection, focus` |

Trench unlocks gated by `player.level >= boss_data[i].level` and `depth_blessing` thresholds (kept in `boss_data`).

**Implementation landed:**
- **`lib/modules/hunts/logic.ts`** — `TRENCH_CONFIG` (6 trenches, verbatim biolumen cost + rarity/drop thresholds), `TRENCH_LEVEL_REQUIREMENT` gate, `CONSUMABLE_TABLE` rarity→type pool, `checkHuntPrereqs` (level / biolumen / 4h cooldown), `resolveHunt` (seeded `${requestId}@${ts}@${nonce}-boss` RNG → miss = shards with Tidewreck's `luck_mod/2` rule, hit = `mintCrate` → consumable | crate by trench). Pure, no I/O — 10 unit tests cover prereqs, determinism, luck=0/100 extremes, and the Tidewreck halving.
- **`lib/modules/shards/model.server.ts`** — `shards` collection upsert keyed by `(wallet, type)` where `type ∈ {common|uncommon|rare|epic|legendary}_shards`. Replaces the legacy `relics` collection.
- **`lib/modules/hunt-logs/model.server.ts`** — append-only audit, unique on `requestId`, indexes by wallet and trench for hunt history queries.
- **`lib/events/hunt-boss/action.server.ts`** — atomic two-stage reservation:
  1. Existing `boss_data` entry → `findOneAndUpdate` with `$elemMatch { name, lastBattle: { $lte: now - 4h } }` + `biolumen: { $gte: cfg.biolumen }` → `$inc` biolumen / experience, `$set` `boss_data.$.lastBattle = now` and `last_upgrade_time = now` (mining decay reset, per spec).
  2. First-time hunt → `findOneAndUpdate` with `boss_data.name: { $ne: trench }` + `$push` a fresh `{name, level:1, lastBattle:now}` entry under the same guard.
  Either branch returning `null` means the cooldown gate or biolumen drifted between read and write — surfaces as `rejected:trench-cooldown`. Hit consumables for `focus`/`protection` `$inc` the player counters today; the broader inventory + crate-open flow lands in Phase 8.
- **`lib/events/dispatch.ts`** — registered `hunt-boss` event handler (lazy-loaded for the standalone API runtime).
- **`src/routes/game/hunt.functions.ts`** — Zod-validated server-fn shim that returns `use-standalone-api` (Mongoose is incompatible with the Cloudflare Worker SSR runtime, identical pattern to `raid.functions.ts`).
- **Test status:** 62/62 across the suite (10 new hunt tests).

---

## Phase 8 — NFTs: Chests, Items & Salvage (Weeks 9–10) ✅ **CODE COMPLETE — on-chain mint pending**

### NFT organization (mirrors `services/nft/data/`)

```
/lib/modules/nft/data
├── avatar  (range 0–43)       → Avatar       — items in MongoDB + Metaplex NFTs
├── armor   (range 1000–1012)  → Coral Armor
├── weapon  (range 2000–2019)  → Trident
├── special (range 3000–3014)  → Totem
└── ship    (range 4000–4019)  → Mount
    images/
```

Each template JSON keeps TerraCore's exact shape (so `crate-loot.js` ports unchanged):

```json
{
  "name": "Abyss Shield",
  "id": 1000,
  "item_number": null,
  "edition": "Genesis",
  "print": null,
  "max_supply": 10000,
  "description": "...",
  "image": "ipfs://<cid>",
  "owner": "treasury",
  "type": "armor",
  "rarity": null,
  "attributes": { "damage":0, "defense":0, "engineering":0, "stash":0, "dodge":0, "crit":0, "luck":0 },
  "market": { "listed": false, "price": 0, "seller": null, "created": 0, "expires": 0, "sold": 0 }
}
```

**Collections (MongoDB — source of truth for game state):**

| Collection | Role |
|---|---|
| `item-templates` | Base definitions (loaded from JSON files at boot) |
| `items` | Minted item instances (per-player, with rolled attributes) |
| `item-count` | Global mint counter (`{ supply: 'total', count }`) |
| `crates` | Unopened Sealed Chests |
| `crate-count` | Global crate counter |
| `nft-mints` | Audit log of every item mint |
| `nft-drops` | Audit log of every hunt drop |
| `salvage-log` | Salvage audit |

**On-chain NFTs:**
- **Sealed Chests:** Bubblegum **compressed NFTs** (mint at hunt time, ~$0.00005/mint).
- **Items (Avatar / Coral Armor / Trident / Totem / Mount):** Regular **Metaplex Token Metadata** NFTs in a Collection NFT per slot type. Mint at `open-chest` time; metadata URI points to dynamic JSON that includes the rolled attributes.

### Item-rarity ladder (from `crate-loot.js` — verbatim)

`roll` is the integer in `[0, 99999]` from `shared/rng.generateRandomNumber()`:

```ts
const DEFAULT_LADDERS = {
  common:    [{max:90000,r:'common'},{max:99000,r:'uncommon'},{max:99750,r:'rare'},{max:99950,r:'epic'},{max:Infinity,r:'legendary'}],
  uncommon:  [{max:95000,r:'uncommon'},{max:99000,r:'rare'},{max:99900,r:'epic'},{max:Infinity,r:'legendary'}],
  rare:      [{max:94999,r:'rare'},{max:98999,r:'epic'},{max:Infinity,r:'legendary'}],
  epic:      [{max:97999,r:'epic'},{max:Infinity,r:'legendary'}],
  legendary: [{max:Infinity,r:'legendary'}],
};
```

**Per-crate drop rates:**

| Crate | Common | Uncommon | Rare | Epic | Legendary |
|---|---|---|---|---|---|
| Common chest | 90.000% | 9.000% | 0.750% | 0.200% | 0.050% |
| Uncommon chest | — | 95.000% | 4.000% | 0.900% | 0.100% |
| Rare chest | — | — | 94.999% | 4.000% | 1.001% |
| Epic chest | — | — | — | 97.999% | 2.001% |
| Legendary chest | — | — | — | — | 100% |

### Attribute roll (verbatim from `rollItemAttributes`)

`rarity_index` per rarity: common=1, uncommon=2, rare=3, epic=4 or 5 (50/50), legendary=6. The item gets `rarity_index` attributes.

**Type → guaranteed first attribute:**
- `weapon` → `damage`
- `armor` → `defense`
- `ship` / `special` / `avatar` → random from remaining six (`damage, defense, engineering, dodge, crit, luck`)

**Per-attribute value roll:**
```ts
const roll = rng() * (rarity_index - 0.10 * rarity_index) + 0.10 * rarity_index;
// damage  → roll * 10
// defense → roll * 10
// engineering / dodge / crit / luck → roll (raw)
```

So attribute values fall in `[0.10 * rarity_index, rarity_index]`; damage/defense are multiplied by 10. If `att_count < rarity_index` after rolling, the open is rerolled (max depth 5).

### `open-chest` event

1. Burn the chest cNFT (Bubblegum).
2. Pick `type` uniformly from `['avatar','armor','weapon','special','ship']`.
3. `rollItemRarity(crateRarity, roll)` → final item rarity.
4. Pick a template `id` uniformly from that type's range.
5. Check `print = items.countDocuments({id}) + 1`; if > `max_supply`, reroll.
6. `rollItemAttributes(type, rarity, rng)` → attribute set.
7. Mint Metaplex NFT to player; insert into `items`; bump `item-count`; insert into `nft-mints`.

### Salvage value (`salvageValue` — verbatim)

```ts
flux = damage/2 + defense/2 + engineering*5 + dodge*5 + crit*5 + luck*10;
```

Event `salvage-item`:
- Item must be owned, not equipped, not listed, not already salvaged.
- Credit `flux` BIOLUMEN to `players.biolumen` via Mongo `$inc` (no on-chain mint — BIOLUMEN is DB-only), mark item `salvaged: true, owner: null`, log to `salvage-log`.

### Forging (item upgrades)

Port `services/nft/lib/economy.js` — burn N same-slot items + PEARL → raise level / re-roll attributes per the existing forge curve. Resets `last_upgrade_time`.

### Buying chests (`buy-chest`)

| Crate | Price source |
|---|---|
| Common | `price_feed.price` (dynamic, PEARL) |
| Uncommon | `ceil(10 / price_feed.scrap_usd)` PEARL (target $10) |
| Rare | `ceil(20 / price_feed.scrap_usd)` PEARL (target $20) |
| Epic | `ceil(35 / price_feed.scrap_usd)` PEARL (target $35) |
| Legendary | not purchasable — drop only |

PEARL is burned, `last_upgrade_time` resets, daily counter incremented.

### ✅ Implementation status

**Pure logic** (`lib/modules/nft/`):
- `crate-loot.ts` — `DEFAULT_LADDERS`, `rollItemRarity`, `rollItemAttributes`, `salvageValue`, `pickItemType`, `pickTemplateId` ported verbatim from `crate-loot.js`. RNG draw order preserved so off-chain audits can replay any mint.
- `pricing.ts` — `quoteChest(rarity, feed)` implements the buy-chest price table; `isPurchasable` blocks legendary.
- `templates.ts` — Mareth template catalogue covering every id range (avatar 0–43, armor 1000–1012, weapon 2000–2019, special 3000–3014, ship 4000–4016) with TerraCore-shaped payloads.
- Tests: `crate-loot.test.ts` (27 cases — ladder boundaries, anchor attrs, value bounds, salvage formula) and `pricing.test.ts` (10 cases).

**Models** (`lib/modules/nft/models.server.ts`):
- `ItemTemplateModel`, `ItemModel`, `ItemCountModel`, `CrateModel`, `CrateCountModel`, `NftMintModel`, `NftDropModel`, `SalvageLogModel`, `PriceFeedModel` — every collection from the spec table is present. Each NFT row carries a `chainMint: string | null` field reserved for the future Bubblegum / Metaplex mint address so the on-chain pipeline can attach without a migration.

**Bootstrap** (`lib/modules/nft/seed.server.ts`):
- `bootstrapNft()` upserts every entry from `templates.ts`, ensures `{ supply: 'total', count: 0 }` rows exist in both counters, and seeds a default `price-feed` row. Idempotent — safe to call on every cold start.

**Events** (`lib/events/<event>/action.server.ts`, dispatcher-registered):
- `buy-chest` — atomic `scrap` debit at `quoteChest()` price, serialised `item_number` from `crate-count`, inserts a `crates` row + `nft-drops` audit; resets `last_upgrade_time`.
- `open-chest` — atomic burn (`{ owner, _id, burnt:false, 'market.listed':false }` → `{ burnt:true, owner:null }`), then the reroll loop (depth ≤ 5) using `seedrandom(`${requestId}@${ts}@${nonce}-chest-${depth}`)`. Picks type/rarity/template, enforces `print ≤ max_supply` and `att_count ≥ rarity_index`, mints into `items`, bumps `item-count`, writes `nft-mints`.
- `salvage-item` — atomic `{ equipped:false, salvaged:false, 'market.listed':false }` claim → `{ salvaged:true, owner:null }`, credits `players.biolumen` via `$inc`, writes `salvage-log`.
- `equip-item` — auto-unequips any prior item in the same slot, mirrors the rolled attributes into `players.items[type]` for fast stat lookups.
- `unequip-item` — idempotent slot clear; flips `items.equipped` back to false.

**Dispatcher**: `EventName` extended with `buy-chest | open-chest | salvage-item | equip-item | unequip-item`; lazy `import()` registrations match the existing pattern so the SSR bundle stays small.

**Deferred to a follow-up sub-phase**:
- Bubblegum compressed-NFT mint for Sealed Chests (replace `chainMint:null` write in `buy-chest` / `hunt-boss`).
- Metaplex Token Metadata mint for items at `open-chest` time (dynamic JSON URI keyed off `item_number`).
- Forging (port `services/nft/lib/economy.js` `forgeCrate`) — relocated to Phase 11 alongside the marketplace / consumables port.
---


## Phase 9 — Quests (Week 11) ✅ **CODE COMPLETE — relic-loot path live, cNFT chest drop deferred**

TerraCore's `quest-loot.js` and `quests.js` (start + collect) are ported verbatim into TypeScript and wired into the dispatcher. The PEARL burn, daily board, 5×5 gating table, anti-farm levers, and fractional relic ledger are all live.

**Modules (`lib/modules/quests/`):**
- **`loot.ts`** — pure RNG math: `getLootTable`, `weightedDraw`, `drawAmount`, `computeEffectiveRoll`, `computeDrawCount`, `getAffinityBonus`, `computeInvestmentFactor` (anti-farm Lever B), `JACKPOT_CHANCE` (2%), `RARITY_BUMP`, and the `LOW_TIER_RARITY_MULT` collapse (Lever A2). All randomness threads through `seedrandom(requestId@nonce)` so collect results are reproducible.
- **`logic.ts`** — gating tables (`TIER_LEVEL_REQ`, `TIER_STAT_REQ` / `TIER_STAT_REQ_ITEM`, `TIER_BASE_COST`, `TIER_DURATION_HOURS`, `TIER_BASE_ROLLS`, `TIER_XP`), the canonical `QUEST_TYPE_MAP` (combat→weapon, salvage→special, stealth→armor, fortune→avatar, defense→ship), and `getItemAttributeBonus` which sums across every slot for luck/dodge but only the mapped slot for upgradeable stats.
- **`board.server.ts`** — `ensureBoardForToday()` builds a 25-slot board (one template per `quest_type × tier`) seeded by `mareth-quest-board@<utc-date>` so all nodes resolve to identical picks. Stored as a singleton `quest-board` doc keyed by date.
- **`models.server.ts`** — Mongoose models for `quest-templates`, `quest-board`, `active-quests`, `quest-log`, `relics`. The active-quest schema enforces a `(wallet, board_date, quest_type, tier)` unique index so the slot lock is a hard DB invariant, not a race-prone read-then-write check.
- **`seed.server.ts`** — `seedQuestTemplates()` upserts 125 default Mareth-flavored templates (5 per `questType × tier`) so a fresh DB has options to roll from. Lazy-invoked on the first `start-quest` if the collection is empty; safe to call repeatedly.

**Events (registered in `lib/events/dispatch.ts`):**
- **`start-quest`** (`lib/events/start-quest/action.server.ts`) — validates the daily board slot exists, runs level / stat / item-equipped gates, then atomically debits `TIER_BASE_COST[tier]` from `players.scrap` with a `$gte` guard. Snapshots the equipped item's rarity, level, and primary-stat attribute into the `active-quests` row so collect math is reproducible even if the player swaps gear mid-quest. Resets `last_upgrade_time` to reset the mining-decay clock. On a duplicate-key race (concurrent slot lock), the PEARL debit is refunded and the existing quest id is returned.
- **`collect-quest`** (`lib/events/collect-quest/action.server.ts`) — gates on `completes_at`, computes base roll → effective roll → draw count, applies item rarity floor + per-level chance bonus + affinity bonus draws, runs the weighted loot draws with jackpot rerolls, applies the guaranteed-legendary bracket and investment-factor scaling, then `$inc`'s each rarity bucket into the `relics` collection upsert. The active-quest is flipped to `collected: true` via a guarded `findOneAndUpdate({ collected: false })` before any reward write, so a partial failure cannot double-credit.

**Tests:** `lib/modules/quests/loot.test.ts` + `logic.test.ts` cover 19 cases — loot table shape, deterministic RNG, draw-count brackets, investment factor bounds, affinity cap, gating table coverage, and item-bonus slot scoping. All passing.

**Deferred to a sub-phase / Phase 12:**
- Chest cNFT drops (Bubblegum) when a quest completes — relic payouts work today; chest minting hangs off the existing `nft-drops` audit collection from Phase 8.
- Live PEARL price-feed multiplier on quest cost (`quest_cost_multiplier`) — currently fixed at `1.0`. Phase 12's price-oracle worker job will populate it.
- Discord / Telegram completion webhooks (Phase 13 polish).

---

## Phase 10 — Staking & Reef Vault (Week 12) ✅ **CODE COMPLETE**

In-game staking only — no PDA escrow, no treasury interaction, no on-chain calls. Staked PEARL lives on the player document as `hiveEngineStake`; unstakes go through a 7-day cooldown before they're claimable back into the spendable `scrap` balance.

**Modules (`lib/modules/staking/`):**
- **`logic.ts`** — pure helpers: `UNSTAKE_COOLDOWN_MS` (7d), `computeAvailableAt`, `sumMatured`, `nextMaturityAt`, `isValidAmount` (positive-integer guard). 4 unit tests covering cooldown math, matured-row filtering, earliest-maturity lookup, and amount validation.
- **`models.server.ts`** — `StakeUnlockModel` (per-unstake row with `requestId` unique index for idempotency + `(wallet, claimed, availableAt)` compound index for cheap maturity sweeps) and `StakeLogModel` (append-only audit). One row per unstake keeps concurrent unstakes contention-free and gives a natural audit trail without juggling an array on the player doc.

**Events (registered in `lib/events/dispatch.ts`):**
- **`stake`** — atomic `$inc { scrap: -amount, hiveEngineStake: +amount }` on `PlayerModel` guarded by `scrap >= amount`. Null result distinguishes between `unknown-player`, `access-revoked`, and `insufficient-balance` with the actual balance returned.
- **`unstake`** — atomic `$inc { hiveEngineStake: -amount }` guarded by stake balance, then inserts a `stake-unlocks` row with `availableAt = now + 7d`. A duplicate-key race against a dispatcher retry refunds the stake debit and returns the winning row. A pre-check on `requestId` makes a happy-path retry a free no-op.
- **`claim-rewards`** — sweeps every `{ claimed:false, availableAt <= now }` unlock with per-row `findOneAndUpdate({ claimed:false } → { claimed:true })` so concurrent claims can't double-spend, then `$inc`'s the won total into `scrap` in a single update. Returns `nextAvailableAt` (the earliest still-pending unlock) for the UI countdown, or `nothing-to-claim` with the same hint when nothing matured.

No treasury interaction, no SPL transfer, no AI Gateway / RPC call — staking and unstaking are entirely Mongo state transitions on the player + `stake-unlocks` collection.

*If a player wants to take PEARL off-platform they go `unstake` → wait 7 days → `claim-rewards` → `withdraw`; only the final `withdraw` (Phase 4) touches Solana.*

---



## Phase 11 — Marketplace & Consumables (Week 13) ✅ **CODE COMPLETE — in-game settlement, on-chain escrow deferred**

In-game marketplace only (no Auction House, no custom escrow program). PEARL settles on the player's `scrap` balance; a 5% fee skims into a `marketplace-treasury` accumulator. The same five-event surface ports cleanly to a Metaplex Auction House or custom escrow swap later — only the settle helper inside `buy-item` changes.

**Modules (`lib/modules/marketplace/`):**
- **`logic.ts`** — `MARKETPLACE_FEE_BPS` (500 = 5%), `splitFee(total)` (integer-floor on fee → seller gets the rounding edge), `MIN_LISTING_PEARL` floor (1 PEARL total — the Mareth scale-down of TerraCore's 0.05 HIVE dust rejection), `quoteTotal`, `meetsListingFloor`, `isFiniteIntegerAtLeast`. 7 unit tests covering fee math, rounding, total quotes, and floor checks.
- **`models.server.ts`** — `ConsumableModel` (per-player stacked balances with `market` subdoc), `MarketplaceLogModel` (append-only audit, unique on `(requestId, action)`), `MarketplaceTreasuryModel` (singleton `{ key:'fees', balance, lifetimeFees, lifetimeVolume }`).
- **`consumables.ts`** — the Mareth-renamed consumable table: `ward / focus / surge / tide_call / strike_buff / tide_buff / current_buff / rage_buff / impenetrable_buff / overload_buff / rogue_buff / battle_buff / fury_buff`. Each maps to the exact TerraCore numeric effect (push timestamp into `consumables.<key>_times`, `$inc` `attacks` / `claims`, or reset boss cooldowns). `FORGE_RELIC_COST = 100`. Storage key keeps the `<key>_consumable` suffix for log compatibility.

**Schema extension:** `RelicModel` (Phase 9) was extended with a `market` subdoc + `(market.listed, type)` index so relic stacks can list without a separate listing collection. `ItemModel` already carried `market` (Phase 8); `ConsumableModel` ships with it from Phase 11.

**Events (registered in `lib/events/dispatch.ts`):**
- **`list-item`** — accepts `kind: 'item' | 'relic' | 'consumable'`. Items use an atomic `findOneAndUpdate` guarded by `{ equipped:false, salvaged:false, burnt:false, market.listed:false }`. Stacks reserve up to `qty` into the source row's `market.amount` (capped at held `amount` — matches TerraCore's `Math.min` cap), then re-check the floor on the resulting total. Idempotent on `requestId`.
- **`delist-item`** — clears `market.*` to the unlisted defaults for items, zeroes `market.amount` for stacks. Caller-owned-only guard.
- **`buy-item`** — settles in PEARL with `splitFee()`. Items: atomic listing claim (CAS on `market.price` + `market.seller` so a price update mid-sale becomes `price-changed`), then debit buyer / credit seller / skim fee; if the buyer debit fails after the listing claim, the item is rolled back to the seller. Stacks: atomic `$inc` on both `amount` and `market.amount` of the seller row guarded by `$gte qty`, upserted credit to the buyer's stack, then PEARL settle with the same rollback path. Self-buy rejected. Fee + lifetime volume flow into `marketplace-treasury`.
- **`use-consumable`** — atomic single-unit burn from `ConsumableModel`, then drives the side effect via the `CONSUMABLES` table — adding a new buff is a one-line table entry, no handler edits. `battle_buff` runs the custom `boss_data.$[].lastBattle` reset.
- **`forge-chest`** — burns 100 `<rarity>_relics` (atomic `$gte:100` guard) and forges a `<rarity>` Sealed Chest. Uses the existing `crate-count` serial + `nft-drops` audit from Phase 8; the drop row is tagged `source:'forge'` so analytics can split forge/purchase/hunt-drop. If the burn pulls held below the listed amount, `market.amount` is snapped down so the marketplace can't oversell.

**Mareth consumable mapping (TerraCore parity):**
| TerraCore | Mareth key | Effect |
|---|---|---|
| `protection_consumable` | `ward` | Block all raids for the duration |
| `focus_consumable` | `focus` | Bypass `damage > defense` check + dodge once |
| `attack_consumable` | `surge` | +1 attack charge |
| `claim_consumable` | `tide_call` | +1 claim charge |
| `crit / damage / dodge` | `strike_buff / tide_buff / current_buff` | Temporary stat bumps |
| `rage / impenetrable / overload / rogue / battle / fury` | `rage_buff / impenetrable_buff / overload_buff / rogue_buff / battle_buff / fury_buff` | Themed rare buffs (same numeric effects) |

**Tests:** 7 unit tests in `lib/modules/marketplace/logic.test.ts` (fee math, rounding, floor checks). All passing alongside the existing 60+ Phase 1–10 suite.

**Deferred to a follow-up sub-phase:**
- Metaplex Auction House (or custom escrow swap) — replace the `splitFee` settle path inside `buy-item` only; the event surface stays unchanged. The `marketplace-treasury.balance` accumulator becomes the sweep target for a future treasury payout job.
- PEARL price oracle scaling on `MIN_LISTING_PEARL` — Phase 12's `price-oracle` worker.
- Discord listing webhooks — Phase 13 polish.

---



## Phase 12 — Leaderboard Rewards & DEX Ops (Week 14) ✅ **CODE COMPLETE — on-chain payout guarded by env config**

**Worker job `lb-rewards.ts` — every 15 min** (port `services/lb-rewards/cycle.js`, themed to Mareth):

1. **Drain revenue.** `runLeaderboardCycle` atomically drains three sources via `findOneAndUpdate(..., returnDocument: 'before')`:
   - `revenue-treasury['chest']` — credited by `buy-chest` on every Sealed Chest purchase (price burned from `players.scrap` is mirrored here).
   - `revenue-treasury['marketplace']` — reserved for residue roll-forward.
   - `marketplace-treasury['fees'].balance` — the 5% skim accumulated by Phase 11.
   - `revenue-treasury['registration']` — reserved (current `claim-username` has no fee).
2. **Split per category.** `splitRevenue(total)` divides the pool **25 / 25 / 25 / 25** across **Husbandry / Strength / Vault / Raids**. The last category absorbs rounding residue so `sum(pools) === total`.
3. **Score top-N (N=5)** in `lib/modules/leaderboard/scoring.server.ts`:
   - **Husbandry** → `top by players.engineering`.
   - **Strength** → `top by (damage + defense)`.
   - **Vault** → `top by hiveEngineStake`.
   - **Raids** → `battle_logs` aggregation of `stolen` since cycle start (last 15 min). Cycle-windowed so a hot week of raiding actually wins, not lifetime totals.
4. **Distribute** via `RANK_PAYOUT_BPS = [4000, 2500, 1500, 1000, 1000]` (40/25/15/10/10 %). Unfilled ranks forfeit their share back to a per-category residue.
5. **On-chain payout.** Each winner receives PEARL via `sendPearlFromLeaderboardTreasury` (signed by `LEADERBOARD_TREASURY_PRIVATE_KEY`, separate wallet from the game treasury — failed withdrawals can't drain reward inventory and vice-versa). Per-payout failures are recorded inline with `error` + null `signature` and rolled back into residue.
6. **Residue roll-forward.** Total residue across all categories is credited back into `revenue-treasury['marketplace']` so it joins the next cycle's pool instead of getting stranded.
7. **Audit.** Every tick writes a `leaderboard-cycles` row with `revenueBySource`, `poolByCategory`, full `payouts[]` (rank / wallet / score / amount / signature), `residueByCategory`, and `status` of `ok | skipped | partial | error`.

**Safety guards:**
- If `totalRevenue < MIN_CYCLE_REVENUE`, the cycle records `status: 'skipped'` and returns — revenue stays in the next bucket implicitly (already at 0 after drain, will accrue normally).
- If `LEADERBOARD_TREASURY_*` env vars are unset, the cycle **refunds every drained source** before recording `status: 'skipped'`, so disabling on-chain payout never burns revenue.

**(No BIOLUMEN DEX job)** — BIOLUMEN is an internal Mongo currency with no market, no liquidity pool, and no on-chain footprint. The TerraCore FLUX management cycle is dropped entirely.

**Files added/edited:**
- **Added:** `lib/modules/leaderboard/{logic,logic.test,models.server,scoring.server,cycle.server}.ts`, `server/worker/jobs/lb-rewards.ts`.
- **Edited:** `lib/modules/treasury/repository.server.ts` (shared `loadKeypair` + `sendPearlFromLeaderboardTreasury`), `lib/events/buy-chest/action.server.ts` (credits `revenue-treasury['chest']`), `server/worker/index.ts` (replaced the no-op slot with `runLbRewards`).

**Tests:** 8 unit tests in `logic.test.ts` cover split sums, rounding residue placement, top-N ladder distribution, unfilled-rank forfeiture, and combat scoring.

---

## Phase 13 — Frontend (Week 15) 🟡 **IN PROGRESS — shell + three command-deck routes shipped**

**Shared shell** (`src/components/game/GameShell.tsx`) — inspired by the AFK-Heroes layout the user referenced:
- **Top bar:** Mareth mark, primary nav (Dashboard / Reef / Raid / Abyss / Codex / Quests / Market / Leaderboard), live balance pills for BIO / PEARL / Staked, and a wallet badge with username + truncated address.
- **Left sidebar — Diver Status:** portrait, level, HP + XP bars, Power callout, and a 2-column stat grid (Attack / Defense / Crit / Crit Dmg / Engineering / Luck / Attacks / Claims). Mirrors the field names used by the gameplay logic so wiring to `login-player` later is a straight pass-through.
- **Main slot:** each route renders into a responsive 1-column / 2-column grid that drops to stacked on mobile.

**Routes shipped:**
- `/game/dashboard` — vault meter (claimable PEARL + cap progress), live mine-rate cards (per day / per hour, decay multiplier, husbandry), action-pool panel with segmented Claim / Attack / Boss-key charge bars and "next in" timers, a session summary, and three "next step" cards that deep-link to the Reef / Raid / Abyss routes.
- `/game/reef` — six stat-upgrade rows (Attack / Defense / Engineering / Crit / Dodge / Luck) with per-point cost that scales 1.04× each purchase, a Reef Vault staking panel (stake/unstake form, 7-day cooldown copy, next leaderboard cycle countdown), and a Depth Contribution share meter that mixes your stats against the active reef pool.
- `/game/raid` — username search with live filtering, scoutable target rows (power / vault / shield-or-open status), Raid/Scout actions disabled by shield or empty charges, an Attack Charges panel with segmented bar and crit/luck/power/dodge pills, and a raid history table with dodged/crit badges.

Inventory, quests, abyss, market, and leaderboard intentionally remain separate routes — the existing `/dashboard` (boss-hunt scene) is linked from the top nav as "Abyss" until Phase 13.2 ports it under `/game/abyss`.

**Behaviour today:** all three routes are presentational with stub state (mock claimable PEARL, stub targets, in-memory history). Server-function wiring (`login-player` profile load, mining-rate poll, `upgrade-stat`, `stake` / `unstake` / `claim-rewards`, `raid-player`) lands in a Phase 13.1 sub-phase — the panels already use the same field names and shapes the handlers return.

**Files added/edited:**
- **Added:** `src/components/game/GameShell.tsx`, `src/routes/game/dashboard.tsx`, `src/routes/game/reef.tsx`, `src/routes/game/raid.tsx`.

**Remaining Phase 13 routes** (separate pages, not on the dashboard):
- `/game/abyss` — trench picker, hunt result modal, cooldowns (port from the existing `/dashboard` boss-hunt scene).
- `/game/codex` — inventory, equip/unequip, salvage, forge.
- `/game/quests` — quest board.
- `/game/market` — list/buy items.
- `/game/leaderboard` — top-N per category from `leaderboard-cycles`.
- `/login` — wallet sign-in + token-gate (PEARL ≥ 1000) + username claim (the auth server fns already exist).

Theme tokens: caustic light, bioluminescent palette, coral, deep-blue gradients (`--abyss-deep` / `--glow` / `--pearl` / `--coral`).

---

## Phase 14 — Audit, Devnet → Mainnet (Week 16+)

1. **Server-function security audit** — focus on idempotency, balance-guards, treasury-key isolation, RNG log integrity. *(No Anchor program to audit — gameplay is fully off-chain.)*
2. Sign-in-with-Solana session hardening + rate limiting per server function.
3. Devnet load test: 1k concurrent `claim-pearl` and `raid-player` calls; verify Mongo version-guards + treasury mint queue.
4. Mainnet deploy: create real `PEARL_MINT`, fund treasury, point deposit watcher at mainnet Helius webhook.
5. Liquidity: Raydium PEARL/SOL pool only; submit PEARL to Jupiter token list. (BIOLUMEN has no pool — it never leaves the database.)

---

# Reference Tables (Quick Lookup)

### Mine rate (Husbandry → PEARL per day, no decay)

Computed from `(husbandry+1)² / (12*3600) * 86400` = `(husbandry+1)² * 2`:

| Husbandry | PEARL/day |
|---|---|
| 1 | **8** |
| 5 | 72 |
| 10 | 242 |
| 25 | 1,352 |
| 50 | 5,202 |
| 100 | 20,402 |
| 200 | 80,802 |
| 333 | 223,112 (softcap kicks in above) |

### Decay multiplier (grace shortened to 1 day)

| Days since last sink | Multiplier |
|---|---|
| 0–1 | 1.00 |
| 1–8 | 0.90 |
| 8–15 | 0.81 |
| 15–22 | 0.73 |
| 71+ | 0.25 (floor) |

### Claim / Attack charges

| | Max | Regen |
|---|---|---|
| Claims | 5 | **+1 / 30 min** |
| Attacks | 8 (decays −1 per 5 inactive days, floor 1) | **+1 / 30 min** |

### Salvage value (BIOLUMEN)

```
biolumen = damage/2 + defense/2 + engineering*5 + dodge*5 + crit*5 + luck*10
```

### RNG seed format

```
seed = `${slot}@${signature}@${context}`   // context: 'dodge' | 'boss' | 'crate' | …
rng  = seedrandom(seed);
```

---

# Cross-Cutting Engineering Rules

- Workers in `server/worker/` MUST call `lib/events/*/action.ts` — never repositories directly.
- TanStack `*.functions.ts` MUST be thin adapters: validate input → call event → return result.
- Only `lib/modules/*/*.repository.ts` touches Mongoose models.
- Only `lib/config/config.ts` reads `process.env`.
- All randomness via `lib/modules/rng` (`seedrandom`); never `Math.random()` on seeded paths.
- Every event ships with a Vitest test covering happy path + ≥1 failure mode.
- Keep TerraCore's MongoDB field names verbatim; only theme the UI.

---

# Reference Sources (in this repo)

- `reference/TerraCore-Smart-Contract/shared/mining.js` — mine rate, decay, current scrap.
- `reference/TerraCore-Smart-Contract/shared/rng.js` — seeded RNG primitives.
- `reference/TerraCore-Smart-Contract/services/smart-contract/lib/combat.js` — raid math.
- `reference/TerraCore-Smart-Contract/services/hive-engine/lib/upgrades.js` — stat upgrade costs.
- `reference/TerraCore-Smart-Contract/services/hive-engine/lib/boss.js` — trench config, hunt + crate/consumable/relic drop logic.
- `reference/TerraCore-Smart-Contract/services/nft/lib/crate-loot.js` — rarity ladders, attribute rolls, salvage formula.
- `reference/TerraCore-Smart-Contract/services/nft/lib/crates.js` — open-crate flow.
- `reference/TerraCore-Smart-Contract/services/nft/lib/items.js` — equip / unequip / salvage flow.
- `reference/TerraCore-Smart-Contract/services/nft/data/{avatar,armor,weapon,special,ship}/*.json` — item template schema (ranges 0–43 / 1000–1012 / 2000–2019 / 3000–3014 / 4000–4019).
