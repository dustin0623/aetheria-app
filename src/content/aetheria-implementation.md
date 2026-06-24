# Aetheria — Realms of the Sundered Crown
## Step-by-Step Implementation Plan (Re-skin of Mareth)

> **Preview-first revision.** Aetheria is a fantasy-adventure re-skin of the Mareth / TerraCore game. The revised pages are built as **parallel routes under `/v2/game/*`** so the original `/game/*` pages keep working untouched while the user reviews the new theme. Frontend phases ship first; backend / data-shape changes are deferred until the revision is approved.
>
> **Stack (unchanged):** TanStack Start • React • TypeScript • TailwindCSS v4 • shadcn/ui • MongoDB + Mongoose • Solana SPL `$PEARL` (displayed as `$CROWN` in v2) • Vitest.
>
> **Source of truth for theme content:** `src/content/fantasy-adventure-revision.md` (stat translation, 5 Realms × 3 dungeons, item slots, currency mapping).

---

## Guiding Rules

1. **`/game/*` is frozen.** The original Mareth routes are untouched during the frontend phases. All new work lands under `/v2/game/*`. When the revision is approved, the swap is either a route rename or a redirect from `/game/*` → `/v2/game/*`.
2. **DB field names never change.** `damage`, `defense`, `crit`, `dodge`, `luck`, `favor`, `engineering`, `attacks`, `registrationTime`, `lastBattle`, `pearl`, `unclaimedPearl`, `biolumen`, `hiveEngineStake`, `consumables.focus`, `consumables.protection` stay verbatim. Item slots stay `avatar / armor / weapon / sigil / mount`.
3. **No event renames in frontend phases.** Internal event names (`claim-pearl`, `raid-player`, `abyssal-hunt`, `buy-chest`, `forge-item`, …) remain as-is — they're internal identifiers. v2 pages call the same server functions as v1.
4. **One label registry.** All themed strings flow through `src/lib/game/labels.ts`. v2 components import from there — never hard-code `"PEARL"`, `"Strength"`, `"Trench"`, etc.
5. **Phases A–C are frontend only.** No edits to `lib/events/*`, `lib/modules/*/logic.ts`, or `lib/modules/*/repository.server.ts`. Phase D/E (backend) only runs after the user signs off on the v2 preview.

---

## Route Strategy — `/v2/game/*`

Mirror the existing route tree under a `v2` prefix. The v2 pages can either (a) wrap and restyle the existing page component, or (b) be standalone reskins that import the same hooks/queries. Pick (b) when the original page is small enough to fork; pick (a) when the page is large and the only changes are copy + tokens.

| v1 route (frozen) | v2 route (new) | File |
|---|---|---|
| `/game/dashboard` | `/v2/game/dashboard` | `src/routes/v2/game/dashboard.tsx` |
| `/game/battles` | `/v2/game/battles` | `src/routes/v2/game/battles.tsx` |
| `/game/abyss` | `/v2/game/abyss` | `src/routes/v2/game/abyss.tsx` |
| `/game/quests` | `/v2/game/quests` | `src/routes/v2/game/quests.tsx` |
| `/game/market` | `/v2/game/market` | `src/routes/v2/game/market.tsx` |
| `/game/inventory` | `/v2/game/inventory` | `src/routes/v2/game/inventory.tsx` |
| `/game/leaderboard` | `/v2/game/leaderboard` | `src/routes/v2/game/leaderboard.tsx` |
| `/game/logs` | `/v2/game/logs` | `src/routes/v2/game/logs.tsx` |

Add `src/routes/v2/game/route.tsx` as a v2-specific layout wrapping a `<GameShellV2 />` (forked from `GameShell.tsx`) that uses `LABELS.pages` for nav, the Aetheria color tokens, and links between `/v2/game/*` routes. The v1 `GameShell.tsx` stays untouched.

A small banner at the top of the v2 layout reads "Aetheria preview — [switch to live game](/game/dashboard)" so the user can flip between v1 and v2 in one click.

---

## Phase A — Label Registry, Realm Catalog & Tokens (Day 1) — FRONTEND ✅ COMPLETE

**Goal:** make every themed string and color a one-line switch, with zero rendered impact on v1.

### A.1 — `src/lib/game/labels.ts` (new file)

```ts
export const LABELS = {
  currency: "Crown",
  currencyTicker: "$CROWN",
  currencyAccrued: "Tithe Coffer",
  manaCurrency: "Mana Essence",
  stakeCurrency: "Treasury Bond",
  fragmentsCurrency: "Crown Fragments",

  stats: {
    damage: "Damage", defense: "Defense", crit: "Crit", dodge: "Dodge",
    luck: "Luck", favor: "Favor", engineering: "Engineering",
    attacks: "Attacks", focus: "Focus", protection: "Protection",
  },

  claim: "Collect Tithes",
  raid: "Raise a war-party",
  hunt: "Delve the Realm",
  forge: "Reforge at the Anvil",
  salvage: "Melt down for Crown Fragments",
  upgrade: "Petition the King",

  pages: {
    dashboard: "Your Keep",
    battles: "War Room",
    abyss: "Realms",
    quests: "Guild Hall",
    market: "Bazaar",
    inventory: "Armory",
    leaderboard: "Heralds' Roll",
    logs: "Chronicle",
  },

  slots: { avatar: "Avatar", armor: "Armor", weapon: "Weapon", sigil: "Sigil", mount: "Mount" },
} as const;
```

### A.2 — `src/lib/game/realms.ts` (new file)

5 Realms × 3 dungeons catalog keyed by stable IDs (Sylvanmere, Lumengarde, Frostmark, Emberforge, The Frontline). See full structure in `fantasy-adventure-revision.md`.

### A.3 — Color tokens (append to `src/styles.css`, scoped under `.v2-theme`)

Wrap the Aetheria tokens in a `.v2-theme { ... }` block applied by the `/v2/game` layout so v1 keeps its abyssal palette untouched:

```css
.v2-theme {
  --crown:        oklch(0.82 0.14 78);
  --crown-dim:    oklch(0.55 0.10 70);
  --mana:         oklch(0.78 0.13 290);
  --blade:        oklch(0.65 0.18 25);
  --ward:         oklch(0.70 0.10 240);
  --parchment:    oklch(0.92 0.04 80);
  --ink:          oklch(0.20 0.02 60);
  --gradient-crown: linear-gradient(135deg, var(--crown), var(--crown-dim));
}
```

**Deliverable A:** label registry + realms catalog + scoped tokens compiled. No v1 pixel changes. Build passes.

**Status (shipped):**
- ✅ `src/lib/game/labels.ts` — `LABELS` registry (currency, stats, actions, pages, slots).
- ✅ `src/lib/game/realms.ts` — `REALMS` (5 × 3 dungeons), `REALMS_BY_ID`, `DUNGEONS_BY_ID`, tier→huntTier mapper, `favorGate` per tier (T1:0, T2:25, T3:75, T4:150, T5:250).
- ✅ `.v2-theme` block appended to `src/styles.css` (crown / mana / blade / ward / parchment / ink + keep surfaces + gradient-crown / gradient-keep / shadow-crown). Already in use by `/v2` landing + `/v2/login`.
- ⏭️ Next: Phase B — build `/v2/game/*` pages starting with `src/routes/v2/game/route.tsx` (`GameShellV2`).

---

## Phase B — Build `/v2/game/*` Pages (Day 2–4) — FRONTEND ✅ COMPLETE

For each route in the table above, create the v2 file. Each v2 page:

1. Declares its route under `/v2/game/...`.
2. Uses the same data hooks / server-function calls as its v1 sibling — **no new backend wiring**.
3. Reads every user-facing string from `LABELS`.
4. Renders inside `<GameShellV2 />` with `.v2-theme` color tokens.
5. Swaps Lucide icons to fantasy set (`Crown`, `Castle`, `Scroll`, `Sword`, `Shield`, `Flame`, `Snowflake`, `Leaf`, `Skull`, `Sparkle`).

| Order | v2 file | Notes |
|---|---|---|
| 1 | `src/routes/v2/game/route.tsx` | Layout: `<GameShellV2 />` + `.v2-theme` wrapper + preview banner. |
| 2 | `src/routes/v2/game/dashboard.tsx` | Keep economy tile, themed copy: "Tithe Coffer", "Collect Tithes". |
| 3 | `src/routes/v2/game/battles.tsx` | War Room. Reuse the redesigned battles UI; restyle with Aetheria tokens. |
| 4 | `src/routes/v2/game/abyss.tsx` | Renders `REALMS` from `realms.ts` — 5 sections, 3 dungeon cards each. Each dungeon "Delve" CTA dispatches the existing hunt server-fn with the underlying tier (T1→tier1, T2→tier2, T3→tier3, T4/T5→tier3 with a `favorGate` note shown in the UI but not yet enforced server-side). |
| 5 | `src/routes/v2/game/quests.tsx` | Guild Hall. Re-skin only; quest data flows unchanged. |
| 6 | `src/routes/v2/game/market.tsx` | Bazaar. Currency labels via `LABELS`. |
| 7 | `src/routes/v2/game/inventory.tsx` | Armory. Slot labels via `LABELS.slots`; salvage/forge CTAs via `LABELS`. |
| 8 | `src/routes/v2/game/leaderboard.tsx` | Heralds' Roll. |
| 9 | `src/routes/v2/game/logs.tsx` | Chronicle. |

**Shared v2 components (new, do not touch v1 equivalents):**
- `src/components/game/v2/GameShellV2.tsx` — forked from `GameShell.tsx`.
- `src/components/game/v2/ShopDialogV2.tsx` — only if the existing one can't be reused via props.

**Deliverable B:** every `/v2/game/*` route renders, end-to-end actions work against the existing backend, v1 pages still look identical. Smoke test: login → `/v2/game/dashboard` → claim → `/v2/game/battles` → raid → `/v2/game/abyss` → delve a Frontline dungeon → `/v2/game/inventory` → forge → `/v2/game/market` → list.

**Status (shipped):**
- ✅ `src/components/game/v2/GameShellV2.tsx` — themed shell with `.v2-theme` wrapper, preview banner, LABELS-driven nav (Castle / Sword / Shield / Scroll / Store / Backpack / Trophy / BookOpen), Crown + Mana balance pills, mobile sheet. Exports `Panel`, `CrownButton`, `GhostButton`, `StatPill`, `fmt`.
- ✅ `src/routes/v2/game/route.tsx` — layout route wrapping `<Outlet />` in `GameShellV2`.
- ✅ `src/routes/v2/game/dashboard.tsx` — Your Keep: Tithe Coffer + Collect Tithes (claim), Treasury pills, statline, Petition the King (upgradeStat → husbandry/tideStrength/shellArmor).
- ✅ `src/routes/v2/game/battles.tsx` — War Room: target input + rally war-party (raid action).
- ✅ `src/routes/v2/game/abyss.tsx` — Five Realms × three dungeons from `REALMS`; each Delve dispatches `actions.hunt(...)` with HuntTargetInput derived from the dungeon's `huntTier`; `favorGate` shown per dungeon (UI-only, server enforcement deferred to Phase D).
- ✅ `src/routes/v2/game/quests.tsx` — Guild Hall placeholder copy.
- ✅ `src/routes/v2/game/market.tsx` — Bazaar with Crown/Mana/Treasury pills.
- ✅ `src/routes/v2/game/inventory.tsx` — Armory: 5 slots from `LABELS.slots`, Anvil (forge) + Smelter (salvage) actions.
- ✅ `src/routes/v2/game/leaderboard.tsx` — Heralds' Roll (sample roll until Phase D wires the live data).
- ✅ `src/routes/v2/game/logs.tsx` — Chronicle wired to `useGameLog()` for live entries.
- ⏭️ Next: Phase C — hero art on `/v2/game/dashboard`, themed meta polish per route, and optional `/v2/login` (already exists).

---

## Phase C — Iconography, Hero Art & Meta (Day 5) — FRONTEND ✅ COMPLETE

1. **Hero art.** Generate a fantasy cover (`imagegen`, premium, 1536×768) → `src/assets/aetheria-hero.jpg`. Wire into `/v2/game/dashboard` header and a future `/v2/login` if scoped.
2. **Auth copy preview (optional).** If the user wants the auth flow re-skinned too, add `src/routes/v2/login.tsx` mirroring `/login` with Aetheria copy. Otherwise skip.
3. **Meta tags on `/v2/game/*`** — each route's `head()` sets Aetheria-flavored title/description.
4. **No favicon / no `__root.tsx` head changes** in this phase — those are global and would affect v1.

**Deliverable C:** v2 reads as fantasy end-to-end. User can compare v1 ↔ v2 by toggling the URL prefix.

**Status (shipped):**
- ✅ `src/assets/aetheria-hero.jpg` — fantasy cover (already generated for the v2 landing; reused).
- ✅ `/v2/game/dashboard` header — full-bleed hero art with keep-deep gradient wash + inset vignette; hero also wired into `og:image` / `twitter:image`.
- ✅ Themed `head()` (title + description + og:title + og:description) on every `/v2/game/*` route — set in Phase B and kept route-specific.
- ✅ `/v2/login` already in place from the earlier v2 work; auth re-skin coverage is complete.
- ✅ Iconography swap done in Phase B (`Crown`, `Castle`, `Scroll`, `Sword`, `Shield`, `Flame`, `Snowflake`, `Leaf`, `Skull`, `Sparkle`).
- ✅ No edits to `__root.tsx` head or favicon — v1 remains pixel-identical.
- ⛳ Awaiting review gate before Phase D backend alignment.

---

## ⛳ REVIEW GATE — User signs off on `/v2/game/*` preview

**Do not start Phase D/E until the user has reviewed the v2 routes in preview and explicitly approves.** If the revision is rejected, deleting `src/routes/v2/`, `src/components/game/v2/`, `src/lib/game/labels.ts`, `src/lib/game/realms.ts`, and the `.v2-theme` CSS block restores the codebase fully.

---

## Phase D — Backend Alignment (Day 6–7) — BACKEND ✅ COMPLETE

Only run after Phase C is approved.

1. **Realm-aware hunt catalog.** Extend `lib/modules/hunts/logic.ts` with a `dungeonId → { tier, favorGate, biolumenCost, lootTable }` lookup so the 15 dungeons resolve through the formula. T1–T3 reuse existing tier numbers; T4/T5 (Frontline) reuse the highest tier with `favorGate` bumped.
2. `lib/events/hunt-boss/action.server.ts` accepts an optional `dungeonId`; falls back to existing trench logic when unset (back-compat with v1).
3. Vitest: cover each of the 15 dungeons → a valid hunt resolution.
4. Audit other modules that hardcode trench/abyss copy in server responses (event-log strings, toasts emitted from server). Convert to neutral keys the frontend translates.

**Deliverable D:** `bunx vitest run lib/modules/hunts` green; v2 abyss page can target all 15 dungeons end-to-end with realm-specific gating.

**Status (shipped):**
- ✅ `lib/modules/hunts/logic.ts` — added `DUNGEON_CATALOG` (15 dungeons across 5 Realms), `DUNGEON_IDS`, `resolveDungeon(id)`, and a `DungeonEntry` type `{ id, realmId, tier, trench, favorGate, biolumenCost }`. Tier→trench map: T1→Tidewreck, T2→Lumengrove, T3→Voidshelf, T4→Cradle, T5→Sunspire. Favor gates: T1:0, T2:25, T3:75, T4:150, T5:250.
- ✅ `checkHuntPrereqs(...)` now accepts an optional `favorGate` and `player.favor`; emits new `favor-gate` rejection reason with `{ required, have }` detail. Existing v1 calls (no `favorGate`) keep the original three-gate behaviour.
- ✅ `lib/events/hunt-boss/action.server.ts` — `HuntBossInput` now `{ requestId, wallet, trench?, dungeonId? }`. When `dungeonId` is set, the handler resolves the dungeon (`resolveDungeon`), maps to the underlying trench, and enforces the favor gate. When unset, it falls back to the v1 `trench` path (back-compat). Result payload now includes `trench` and (when applicable) `dungeonId`. New result statuses: `invalid-dungeon`, `rejected:favor-gate`.
- ✅ Vitest: `bunx vitest run lib/modules/hunts` — **17/17 passing**. New cases cover the favor-gate prereq, all 15 dungeons resolving to a valid trench + hunt outcome, and the T4/T5 Frontline favor thresholds (150, 150, 250).
- ✅ Audit of server-emitted copy: `lib/events/**` and `lib/modules/**` only reference `trench`/`pearl`/`biolumen` as **DB field names and internal identifiers** (per Guiding Rule #2). No server response strings or toasts carry user-facing themed copy that would need re-keying — the frontend `LABELS` registry is already the single translation point.
- ⏭️ Next: Phase E — promote v2 → primary, swap favicon/global meta, update `AGENTS.md` and `spinoff-ideas.md`, full `bun run build` + `bunx tsgo --noEmit` + `bunx vitest run`.

---


## Phase E — Promote v2 → primary, Docs & Cleanup (Day 8) — BACKEND/OPS, after Phase D

1. **Route promotion.** Either:
   - Move `src/routes/v2/game/*` → `src/routes/game/*` (replace originals), OR
   - Add a redirect from `/game/*` → `/v2/game/*` and keep v2 as the canonical path.
   Decision belongs to the user.
2. Delete the preview banner; rename `GameShellV2` → `GameShell` (if v1 was replaced).
3. Update `src/content/spinoff-ideas.md` to mark Aetheria as the active theme.
4. Add to `AGENTS.md`: "User-facing strings flow through `src/lib/game/labels.ts`. Never hard-code themed copy."
5. Global meta + favicon swap in `src/routes/__root.tsx`.
6. Full check: `bun run build`, `bunx tsgo --noEmit`, `bunx vitest run`. All green.

**Deliverable E:** ship-ready Aetheria re-skin as the primary game.

---

## Out of Scope (explicitly)

- **Phaser 3 integration** — tracked separately in `fantasy-adventure-revision.md` §5.
- **New gameplay systems** (co-op, real-time, party play, classes).
- **Schema migrations** — none of `players`, `items`, `quests`, `battle-logs`, `deposits`, `withdrawals` change in any phase of this plan.
- **Token / on-chain changes** — `$PEARL` SPL mint stays; `$CROWN` is purely a display label.
- **New events under `lib/events/`** during Phases A–C. Phase D only extends existing event payloads.

---

## Rollback Plan

- **Before Phase E:** delete `src/routes/v2/`, `src/components/game/v2/`, `src/lib/game/labels.ts`, `src/lib/game/realms.ts`, and the `.v2-theme` CSS block. v1 is untouched.
- **After Phase E:** revert the route move / redirect and restore `GameShell.tsx`. Since DB field names never changed, no data migration is needed at any point.
