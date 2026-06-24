# Architecture Remediation Plan

> Step-by-step, phased plan to bring the codebase into full compliance with
> [`nextjs-architecture.md`](./nextjs-architecture.md).
>
> Each phase is self-contained and ends in a **green build + passing tests**.
> Do not start a phase until the previous one is merged and verified.

---

## Why this plan exists

An audit found the project is organized **by domain**, but the canonical
architecture requires it to be organized **by collection**, with a
`repository` layer as the *only* code that touches Mongoose. The gaps are:

| # | Violation | Architecture rule |
|---|---|---|
| 1 | Module folders bundle multiple Mongo collections | "Each module folder = one collection" |
| 2 | Events / logic import Mongoose models directly | Rules #8, #9 — DB access only in repositories |
| 3 | Only 4–5 of ~25 collections have a `repository.server.ts` | Repository is the only DB layer |
| 4 | `process.env` read outside `config.ts` | Rule #10 |
| 5 | `app/game/layout.tsx` calls a repository directly | Component → Repository forbidden |
| 6 | File names deviate (`models.server.ts`, `action.server.ts`, logic-only modules) | Module/Event file roles |

The phases below fix these in dependency-safe order: **config → repositories →
collection split → caller cleanup → naming/tests**. We fix the foundational,
low-risk items first so later structural moves are mechanical.

---

## Collection inventory (target state)

These ~25 collections must each become their own single-collection module
under `/lib/modules`:

| Collection (model) | Currently lives in |
|---|---|
| `Player` | `players/` ✅ already 1:1 |
| `Deposit` | `deposits/` ✅ |
| `Withdrawal` | `withdrawals/` ✅ |
| `Shard` | `shards/` ✅ |
| `BattleLog` | `battle-logs/` ✅ |
| `HuntLog` | `hunt-logs/` ✅ |
| `EventLog` | `event-log/` ✅ |
| `ItemTemplate`, `Item`, `ItemCount`, `CrateCount`, `Crate`, `NftMint`, `NftDrop`, `SalvageLog`, `PriceFeed` | `nft/` (9 collections) |
| `QuestTemplate`, `QuestBoard`, `ActiveQuest`, `QuestLog`, `Relic` | `quests/` (5 collections) |
| `Consumable`, `MarketplaceLog`, (treasury) | `marketplace/` (multiple) |
| `RevenueTreasury`, `LeaderboardCycle` | `leaderboard/` (2) |
| `StakeUnlock`, `StakeLog` | `staking/` (2) |

Logic-only folders that hold **no collection** and must be relocated (see
Phase 4): `auth/`, `combat/`, `hunts/`, `mining/`, `rng/`, `upgrades/`.

---

## Phase 0 — Baseline & guardrails

**Goal:** lock in a known-good starting point and make violations measurable.

1. Confirm `pnpm build` and `pnpm test` are green. Record current output.
2. Add a lightweight check script (e.g. `scripts/arch-lint.mjs`) that greps for
   the forbidden patterns and prints counts:
   - `process.env` outside `lib/config/config.ts`
   - imports of `*model.server` / `*models.server` outside `repository.server.ts`
   - repository imports inside `app/`, `components/`, `server/`
3. Commit the current violation counts as the baseline to track progress.

**Exit criteria:** build green, baseline numbers recorded.

---

## Phase 1 — Centralize configuration (`process.env`)

**Goal:** satisfy rule #10. Lowest risk, unblocks everything else.

1. Inventory every `process.env` read outside config:
   - `lib/modules/auth/gate-check-rpc.server.ts`
   - `lib/modules/auth/session-cookie.server.ts`
   - `lib/modules/auth/session-token.server.ts`
   - `app/api/auth/login/route.ts`
   - `app/api/auth/claim-username/route.ts`
   - `server/*` entrypoints
2. Add the corresponding typed fields to `lib/config/config.ts` (validate at
   load; throw on missing required vars).
3. Replace each `process.env.X` with `config.x`.
4. Leave `server/*` runtime bootstrap env reads only if they must run before
   config loads; otherwise route them through `config` too.

**Exit criteria:** arch-lint reports **0** `process.env` reads outside
`config.ts`; build + tests green.

---

## Phase 2 — Introduce repositories for every collection

**Goal:** satisfy rules #8 / #9 without moving any files yet. This is the
critical decoupling step — once every collection has a repository and all
callers use it, the Phase 3 folder split becomes a safe rename.

For **each** collection that lacks one, add a `repository.server.ts` exposing
the queries its events need:

1. Start with the collections already in 1:1 folders that still lack a repo
   (`deposits`, `shards`, `battle-logs`, `hunt-logs`).
2. Then the multi-collection folders (`nft`, `quests`, `marketplace`,
   `leaderboard`, `staking`) — create one repository function set per
   collection, even while they still share a folder.
3. Each repository:
   - imports `connectDatabase()` and calls it before queries
   - imports only its own model
   - exposes intention-revealing functions (`findItemById`, `insertCrate`, …)
   - contains **no** business logic (that stays in events/logic)
4. Update events/logic to import from the new repositories **instead of**
   importing models. Do this collection-by-collection.

**Exit criteria:** arch-lint reports **0** model imports outside
`repository.server.ts`; every collection has a repository; build + tests green.

---

## Phase 3 — Split modules to one collection per folder

**Goal:** satisfy the core "module folder = one collection" rule. Now purely a
file-move exercise because repositories already isolate DB access.

Do **one source folder at a time**, rebuilding after each:

1. **`nft/` → 9 folders:** `item-templates/`, `items/`, `item-count/`,
   `crate-count/`, `crates/`, `nft-mints/`, `nft-drops/`, `salvage-log/`,
   `price-feed/`.
2. **`quests/` → 5 folders:** `quest-templates/`, `quest-board/`,
   `active-quests/`, `quest-log/`, `relics/`.
3. **`marketplace/` → `consumables/`, `marketplace-logs/`,
   `marketplace-treasury/`.**
4. **`leaderboard/` → `revenue-treasury/`, `leaderboard-cycles/`.**
5. **`staking/` → `stake-unlocks/`, `stake-log/`.**

For each new folder, move the matching `model`, `repository`, `logic`, `types`,
and `test` slices in, then update import paths via find-and-replace. Use the
`Move` tool so history stays clean; rebuild after each folder to catch broken
imports immediately.

**Exit criteria:** every folder under `lib/modules` maps to exactly one Mongo
collection; build + tests green.

---

## Phase 4 — Relocate logic-only modules

**Goal:** `lib/modules` should contain only collection modules.

The folders `auth/`, `combat/`, `hunts/`, `mining/`, `rng/`, `upgrades/` hold no
collection. For each:

1. If the code is **pure domain logic** tied to one collection, fold it into
   that collection's `logic.ts` (e.g. combat math near `battle-logs`).
2. If it is **cross-cutting / stateless** (e.g. `rng`, signature verification in
   `auth`), move it to `lib/shared/` (or `lib/utils.ts` for small helpers).
3. Update all import paths.

**Exit criteria:** no logic-only folders remain in `lib/modules`; build green.

---

## Phase 5 — Clean up callers (components, routes, actions, workers)

**Goal:** enforce the dependency table everywhere.

1. **`app/game/layout.tsx`:** replace the direct
   `findPlayerByWallet` repository call with an event (e.g.
   `lib/events/get-player-session/action.ts`). Components must never import
   repositories.
2. Re-verify every Route Handler and Server Action is thin (delegates to an
   event only).
3. Re-verify workers in `server/worker` call events, never repositories/models.
4. Normalize the import alias: replace stray `@lib/...` with `@/lib/...`.

**Exit criteria:** arch-lint reports **0** repository/model imports in
`app/`, `components/`, `server/`; build + tests green.

---

## Phase 6 — Naming conventions & tests

**Goal:** match the prescribed file roles exactly.

1. Rename `models.server.ts` → `model.server.ts` (each is now single-collection).
2. Decide and standardize event file naming: the doc shows `action.ts`; the code
   uses `action.server.ts`. Pick one and apply repo-wide (update `dispatch.ts`
   and all imports).
3. Ensure each module has the standard set where applicable:
   `model.server.ts`, `repository.server.ts`, `logic.ts`, `types.ts`, `test.ts`.
4. Add/restore Vitest coverage for every critical event and logic function
   touched during the refactor.

**Exit criteria:** file names match the architecture doc; `pnpm test` green with
coverage on critical workflows.

---

## Phase 7 — Final verification & doc sync

1. Run the arch-lint script — all categories must report **0**.
2. `pnpm build`, `pnpm test`, and a manual smoke test of login + one game flow.
3. Update `nextjs-architecture.md`'s folder example if any module names changed.
4. Remove the temporary arch-lint baseline notes; keep the script as CI guard.

**Exit criteria:** full compliance, green pipeline, docs in sync.

---

## Execution order summary

```
Phase 0  Baseline + arch-lint guard
Phase 1  process.env → config.ts
Phase 2  Add repositories for every collection   ← critical decoupling
Phase 3  Split folders to 1 collection each       ← mechanical after Phase 2
Phase 4  Relocate logic-only modules
Phase 5  Clean up components/routes/actions/workers
Phase 6  Naming + tests
Phase 7  Verify + sync docs
```

Each phase is independently shippable and reversible. Phase 2 is the linchpin:
once every collection is behind a repository, the structural moves in Phases 3–4
carry almost no behavioral risk.
