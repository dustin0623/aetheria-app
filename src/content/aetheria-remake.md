# Aetheria — In-Place Remake Plan
## Replace Mareth with Aetheria on the canonical `/game/*` routes

> **Goal.** Convert the live Mareth game to **Aetheria — Realms of the Sundered Crown** in place. The `/v2/game/*` preview proved the theme; this plan ports that work onto the real `/game/*` routes and removes `/v2` entirely. After this plan, there is only one game and one theme.
>
> **Stack (unchanged):** TanStack Start • React • TypeScript • Tailwind v4 • shadcn/ui • MongoDB + Mongoose • Solana SPL `$PEARL` (displayed as `$CROWN`) • Vitest.
>
> **Companion docs:**
> - `src/content/fantasy-adventure-revision.md` — canonical fiction, stat translation, 5 Realms × 3 dungeons, currency mapping.
> - `src/content/aetheria-implementation.md` — `/v2` preview plan (Phases A–D shipped). This doc supersedes its Phase E.
> - `src/content/mareth-implementation.md` — original Mareth spec. Now historical; field names listed there stay, the user-facing fiction does not.

---

## Guiding Rules (unchanged from the preview plan)

1. **DB field names never change.** `damage`, `defense`, `crit`, `dodge`, `luck`, `favor`, `engineering`, `attacks`, `registrationTime`, `lastBattle`, `pearl`, `unclaimedPearl`, `biolumen`, `hiveEngineStake`, `consumables.focus`, `consumables.protection`, item slots `avatar / armor / weapon / sigil / mount` — all verbatim.
2. **Internal event names never change.** `claim-pearl`, `raid-player`, `abyssal-hunt`, `buy-chest`, `forge-item`, `stake-pearl`, … stay as-is. They are identifiers, not copy.
3. **One label registry.** Every user-facing string flows through `src/lib/game/labels.ts`. No hard-coded `"PEARL"`, `"Strength"`, `"Trench"`, etc. in components.
4. **One theme.** The Aetheria palette becomes the global theme on `:root` / `.dark`. The scoped `.v2-theme` class is removed.
5. **One route tree.** `/game/*` is the only game surface. `/v2/*` is deleted; no redirects (the preview was never linked publicly).

---

## Source → Target Mapping

The `/v2/game/*` files are the source of truth for layout, copy, and tokens. The `/game/*` files are the targets — each one is overwritten by its v2 sibling, then the v2 file is deleted.

| Source (`/v2/game`) | Target (`/game`) | Notes |
|---|---|---|
| `v2/game/route.tsx` | *(deleted)* | v2-only layout wrapper — its shell becomes the new `GameShell`. |
| `v2/game/dashboard.tsx` | `game/dashboard.tsx` | Hero art + Tithe Coffer + Collect Tithes. |
| `v2/game/battles.tsx` | `game/battles.tsx` | War Room. |
| `v2/game/abyss.tsx` | `game/abyss.tsx` | 5 Realms × 3 dungeons via `REALMS` + `dungeonId` server payload. |
| `v2/game/quests.tsx` | `game/quests.tsx` | Guild Hall. |
| `v2/game/market.tsx` | `game/market.tsx` | Bazaar. |
| `v2/game/inventory.tsx` | `game/inventory.tsx` | Armory (5 slots, Anvil, Smelter). |
| `v2/game/leaderboard.tsx` | `game/leaderboard.tsx` | Heralds' Roll. |
| `v2/game/logs.tsx` | `game/logs.tsx` | Chronicle. |
| `components/game/v2/GameShellV2.tsx` | `components/game/GameShell.tsx` | Renamed, preview banner stripped. |

For each route swap:
- Change `createFileRoute("/v2/game/...")` → `createFileRoute("/game/...")`.
- Replace any `import ... from "@/components/game/v2/GameShellV2"` with `@/components/game/GameShell`.
- Drop the `.v2-theme` wrapper className — tokens are global now.

---

## Phase 1 — Promote the Theme to Global (½ day) ✅ SHIPPED

**Goal:** Aetheria tokens become the app's default theme; the abyssal Mareth palette is removed.

1. ✅ **`src/styles.css`** — `:root` now holds the Aetheria warm-keep palette (crown / mana / blade / ward / parchment / ink + keep surfaces + `--gradient-crown` / `--gradient-keep` / `--shadow-crown`). All shadcn surface tokens (`--background`, `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`, `--accent`, `--border`, `--input`, `--ring`) remapped. Legacy Mareth atmospheric tokens (`--abyss*`, `--glow*`, `--pearl`, `--coral`, `--gradient-abyss`, `--shadow-glow`, `--shadow-deep`) are kept as **aliases** pointing at Aetheria values so any v1 page still using `bg-abyss-deep` / `text-pearl` renders warm-keep without per-page edits.
2. ⏭️ **`.v2-theme` block** kept for now — still referenced by `/v2/*` routes and `GameShellV2`. Removed in Phase 3 with the rest of `/v2`.
3. ✅ **Hero art / OG.** `src/routes/__root.tsx` head now uses `src/assets/aetheria-hero.jpg` for `og:image` and `twitter:image`, default `<title>` is "Aetheria — Realms of the Sundered Crown", description rewritten ($CROWN / realms / heralds / tithe). Favicon left as-is — flagged for design.
4. ✅ **Scrollbar** retoned to warm-keep (crown-dim track, crown-gold hover).

**Deliverable 1:** the entire app reads as Aetheria with zero per-page changes. Old `/game/*` pages still render their Mareth copy, but in the new palette.

---


## Phase 2 — Retheme `/game/*` Pages In Place (1 day) ✅ SHIPPED

> **Pivot from the original plan:** the `/v2/game/*` preview was incomplete, so no port happened. Instead the existing Mareth `/game/*` pages were rethemed in place — copy, asset imports, and head metadata were updated; layout, components, server-function calls, and DB / event names were untouched.

**What changed**

1. ✅ **Bulk vocab pass** across `src/routes/game/*.tsx` + `src/components/game/GameShell.tsx` + `src/components/game/ShopDialog.tsx` (word-boundary regex, v2 excluded):
   - `Mareth` → `Aetheria`
   - `PEARL` → `CROWN` (currency display)
   - `BIOLUMEN` → `MANA`, `Biolumen` → `Mana`
   - `Trenches` → `Realms`, `Trench` → `Realm`
2. ✅ **Hero / feature art swap** in `dashboard.tsx` and `battles.tsx`:
   - `mareth-hero.jpg` → `aetheria-hero.jpg`
   - `mareth-feature-reef.jpg` → `aetheria-feature-delve.jpg`
   - `mareth-feature-hunt.jpg` → `aetheria-feature-heralds.jpg`
   - `mareth-feature-chest.jpg` → `aetheria-feature-reliquary.jpg`
3. ✅ **Dashboard nav cards** rewritten to Aetheria flavor: `Delve / Realms`, `Decrees / Guild Hall`, `War / War Room`, with warm-keep gradients replacing the abyssal navy/violet/crimson tints.
4. ✅ **Demo player flavor** in `GameShell.DEMO_DIVER`: `Tideborn Merfolk` → `Wandering Knight`, `Frozen Spire` → `Frostmark Reach`.
5. ✅ **Per-route `head()`** titles & descriptions retoned (`Realms — Aetheria` with realms/heralds/relics copy).
6. ⏭️ **Slot keys untouched.** `SlotKey = "Avatar" | "Trident" | "Coral Armor" | "Mount" | "Totem"` (in `src/lib/game/types.ts`) is treated as a field-name identifier per Guiding Rule 1 — the visible re-label to `Weapon / Armor / Sigil` flows through `LABELS.slots` and is a follow-up display-mapping pass.
7. ⏭️ **Item content** (e.g. `Tide Fang`, `Pearl Ward`, `Abyssal Drifter`) kept as-is — flavor text only, no theme leak (palette is now warm-keep). A naming pass can land later.

**What was deliberately NOT changed**

- Code identifiers: `useDiver`, `DiverSnapshot`, `useDiverActions`, `useDiverSnapshot`, `pearl`, `pearlStake`, `biolumen`, `bossKeys`, `claimablePearl`.
- CSS class names containing `abyss`/`glow`/`pearl`/`coral` — these resolve to warm-keep tokens via the Phase 1 alias remap.
- Server functions, event names, schema, route paths.

**Verification:** `bunx tsgo --noEmit` clean.

**Deliverable 2:** every `/game/*` route renders Aetheria copy on a warm-keep palette. No `/v2` port required.


---

## Phase 3 — Delete `/v2` and Loose Ends (½ day)

## Phase 3 — Delete `/v2` and Loose Ends (½ day) ✅ SHIPPED

1. ✅ **Deleted directories** — `src/routes/v2/` and `src/components/game/v2/` removed entirely (landing page, login, all 8 game routes, layout wrapper, and `GameShellV2`).
2. ✅ **Removed `.v2-theme` block** from `src/styles.css` — Aetheria tokens already live on `:root` from Phase 1, no scoped overrides remain.
3. ✅ **`__root.tsx` nav** — no `/v2` links existed; nothing to remove.
4. ⏭️ **Auth re-skin** — `/v2/login` had no copy worth porting; `/login` is unchanged.
5. ✅ **Route tree** auto-regenerates via the TanStack Router Vite plugin on next build.

**Verification:** `rg "/v2|v2-theme|GameShellV2" src/` returns zero hits outside `src/content/` (historical docs). `bunx tsgo --noEmit` clean.

**Deliverable 3:** `/v2` fully gone. `/game/*` is the only game surface.

---


## Phase 4 — Docs, Tests & Final Verification (½ day)

1. **`AGENTS.md`** — add: *"User-facing strings flow through `src/lib/game/labels.ts`. Never hard-code themed copy (`PEARL`, `Strength`, `Trench`, …). DB field names and event names remain on the Mareth internal vocabulary — see `src/content/mareth-implementation.md` for the field reference."*
2. **`src/content/spinoff-ideas.md`** — mark Aetheria as the active live theme.
3. **`src/content/aetheria-implementation.md`** — append a short closing note: *"Phase E superseded by `aetheria-remake.md`. The /v2 preview was promoted and removed on <date>."*
4. **`src/content/mareth-implementation.md`** — add a banner at the top: *"Historical spec. The live theme is Aetheria — see `aetheria-remake.md`. Field names and event names in this file remain authoritative for the backend; user-facing copy is superseded by `LABELS`."*
5. **Tests.** Run the full suite:
   - `bunx vitest run`
   - `bunx tsgo --noEmit`
   - `bun run build`
   Expect all green. Hunt tests (15 dungeons + favor gates from Phase D of the preview plan) must still pass against the now-canonical `/game/abyss`.
6. **Visual sweep.** Click through every `/game/*` route in preview. Confirm: no abyss/teal colors leak, no "PEARL" / "Strength" / "Trench" strings remain in the UI, hero art renders, favicon updated.

**Deliverable 4:** ship-ready Aetheria as the only game. No `/v2`. No Mareth copy. No theme toggle.

---

## Rollback

The previous `/game/*` files and the old global theme block are recoverable from git history. To roll back:

1. `git revert` the Phase 2 / Phase 1 commits.
2. Restore `.v2-theme` and re-add the `/v2` route files from history if the preview is needed again.

Because no DB field, event name, or schema changed at any point, no data migration is involved in either direction.

---

## Out of Scope

- **Phaser 3 client** — still tracked in `fantasy-adventure-revision.md` §5.
- **New gameplay systems** (co-op, real-time, party play, classes).
- **Schema / event rename migrations** — explicitly forbidden by Guiding Rules 1 & 2.
- **Token / on-chain changes** — `$PEARL` SPL mint stays; `$CROWN` is a display label only.
- **Co-existing themes / a theme toggle** — the user picked "completely revise"; there is one theme.
