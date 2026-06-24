# Aetheria — Realms of the Sundered Crown
## Fantasy Adventure Revision (Phaser-Ready)

> A fantasy-adventure re-skin of the TerraCore / Mareth core loop. Same stats, formulas, drop rates, and token sinks — only the **fiction, terminology, art direction, and presentation layer** change. Designed so the current React/TanStack web app can ship the meta-game (idle accrual, raids, market, inventory) while a future **Phaser 3** client renders the action layer (dungeon runs, boss fights, hunts) using the same server functions and Mongo state.

---

## 1. Setting & Tone

**The Sundered Crown.** A thousand years ago the high king's crown shattered across the sky. Each fragment fell into a different realm — a haunted forest, a sunken cathedral, a dragon's caldera, a frozen barrow. Adventurers gather in the free-city of **Aetheria** to mount expeditions, fund their guilds, and recover the shards.

**Tone:** classic high-fantasy adventure — warm taverns, candlelit maps, rune-etched armor, banner heraldry. Not grim-dark, not whimsical. Think *Dragon's Dogma* meets *Slay the Spire* meets *Hollow Knight* maps.

**Why fantasy:** it's the most legible genre for a Phaser side-scroller / top-down tile game. Sprites, tilesets, particle effects, and audio cues are abundant and the player vocabulary (sword, shield, potion, gold, mana, dungeon, loot, boss) needs zero onboarding.

---

## 2. Theme → Stat Translation

Reuses the **exact MongoDB field names and player-facing stat labels** from TerraCore so all ported formulas, UI components, and tooltip strings drop in unchanged. Only the **currency, lore wrappers, and activity names** change — the stat sheet a player sees is identical to TerraCore.

### Stats (identical to TerraCore — DO NOT rename)

| Field | Label | Notes |
|---|---|---|
| `damage` | **Damage** | Primary offense |
| `defense` | **Defense** | Mitigation |
| `crit` | **Crit** | Critical chance |
| `dodge` | **Dodge** | Avoidance |
| `luck` | **Luck** | Loot / RNG modifier |
| `favor` | **Favor** | Unlocks deeper Realms |
| `engineering` | **Engineering** | Income / crafting |
| `attacks` | **Attacks** | Raid charges |
| `registrationTime` | **Registration Time** | New-user shield (24h) |
| `lastBattle` | **Last Battle** | Raid cooldown (60s) |
| `consumables.focus` | **Focus** | Bypass enemy defense once |
| `consumables.protection` | **Protection** | 24h raid immunity |

### Currency & meta (re-skinned)

| TerraCore Field | **Aetheria Label** |
|---|---|
| `players.pearl` | **$CROWN** *(in-game gold)* |
| `players.unclaimedPearl` | **Tithe Coffer** *(idle gold in your keep)* |
| `players.biolumen` | **Mana Essence** *(spent on dungeon runs)* |
| `hiveEngineStake` | **Treasury Bond** *(staked Crown → vault cap)* |

### Activities

| TerraCore | **Aetheria** |
|---|---|
| Mining | **Tithes** collected from your **Keep** (income tick) |
| Raid | **Skirmish** — a war-party raids a rival's keep |
| Boss fight | **Dungeon Delve** into one of fifteen dungeons across five Realms |
| Quest | **Adventurer's Contract** posted at the Guild Hall |
| Crate / Chest | **Reliquary** (Common / Rare / Epic / Mythic) |
| Relic / Shard | **Crown Fragments** *(currency for forging)* |
| Stake | **Bond Crown to the Treasury** |

### Item Slots (identical to TerraCore — DO NOT rename)

`avatar`, `armor`, `weapon`, `sigil`, `mount`

| Slot | Flavor |
|---|---|
| **Avatar** | Hero portrait / heraldry |
| **Armor** | Plate, mail, robes (class-skinned) |
| **Weapon** | Sword, bow, staff, axe, hammer |
| **Sigil** | Rune charm / focus item |
| **Mount** | Horse, griffon, direwolf, ram, drake |

---

## 2.5 The Five Realms

Aetheria is bordered by four sovereign realms, each holding back the corruption from the fifth — **the Frontline**, where dragons and demons claw at the world. Each Realm contains **3 dungeons** scaling in tier and Favor gate.

### Realm I — **Sylvanmere** *(Elven Realm)*
Ancient evergreen kingdom of the high elves. Moss-covered ruins, moonlit glades, songbird wardens.

| Dungeon | Tier | Theme |
|---|---|---|
| **Whisperroot Hollow** | T1 | Corrupted dryads, awakened treants |
| **The Moonweave Spire** | T2 | Fallen elven mages, mirror-wraiths |
| **Thornwarden's Vault** | T3 | Cursed elven prince, briar-bound knights |

### Realm II — **Lumengarde** *(Human Realm — Holy City)*
The walled holy city and its surrounding cathedral grounds. Paladins, inquisitors, relic-vaults.

| Dungeon | Tier | Theme |
|---|---|---|
| **The Sunken Chapel** | T1 | Heretic cultists, restless martyrs |
| **Cathedral of Bones** | T2 | Fallen paladins, bone-choir liches |
| **Vault of the Saint-King** | T3 | Possessed relic-saint, divine constructs |

### Realm III — **Frostmark** *(Frost Realm — Beastfolk)*
Tundra and glacier-locked steppes. Home to bear-kin, wolf-clans, and frost-giants.

| Dungeon | Tier | Theme |
|---|---|---|
| **The Howling Cairns** | T1 | Feral beast-kin, frost wolves |
| **Icehome Stronghold** | T2 | Berserker chieftains, mammoth riders |
| **Throne of the Frost Jarl** | T3 | Frost-giant warlord, rime-bound shamans |

### Realm IV — **Emberforge** *(Fire Realm — Dwarves)*
Volcanic mountain halls. Forge-cities, magma rivers, dwarven war-foundries gone rogue.

| Dungeon | Tier | Theme |
|---|---|---|
| **The Soot Warrens** | T1 | Goblin smelters, fire-rats |
| **Anvilheart Foundry** | T2 | Runic golems, mad forge-priests |
| **The Magma Crown** | T3 | Dwarven warlord, lava elementals |

### Realm V — **The Frontline** *(Endgame — Dragons & Demons)*
Where all four realms send their banners. A scorched no-man's land between worlds, the wound the other realms guard against.

| Dungeon | Tier | Theme |
|---|---|---|
| **The Breach** | T4 | Demonic vanguard, hellhounds |
| **Wyrmscar Wastes** | T4 | Drake broods, lesser dragons |
| **The Sundered Gate** | T5 | Dragon-lord & demon-prince twin boss |



---

## 3. UI Surface Rewrite

The current `/game/*` routes stay exactly as they are — same paths, same page titles. Only in-page copy, icons, and flavor text change.

| Route | Page | Aetheria copy / flavor |
|---|---|---|
| `/game/dashboard` | Dashboard | "Your Keep" — income tick, claim Tithes |
| `/game/battles` | Battles | "War Room" — raise a war-party against a rival |
| `/game/abyss` | Abyss | Renders the **5 Realms × 3 dungeons** (Sylvanmere, Lumengarde, Frostmark, Emberforge, Frontline) |
| `/game/quests` | Quests | "Adventurer's Contracts" posted at the Guild Hall |
| `/game/market` | Market | "Bazaar" — list / buy items |
| `/game/inventory` | Inventory | "Armory" — equip / salvage / forge |
| `/game/leaderboard` | Leaderboard | "Heralds' Roll" |
| `/game/logs` | Logs | "Chronicle" |

### Iconography palette

- **Damage / Defense / Crit / Dodge / Luck** → sword, kite-shield, crosshair, boot, four-leaf clover
- **Crown** → coin/crown stack, gold gradient (`#FFD27A → #C98B2A`)
- **Mana Essence** → vial/wisp, teal-violet (`#8FE3FF → #9D6BFF`)
- **Favor** → laurel wreath, parchment cream


### Color tokens (proposed additions to `src/styles.css`)

```css
--crown:        oklch(0.82 0.14 78);   /* gold */
--crown-dim:    oklch(0.55 0.10 70);
--mana:         oklch(0.78 0.13 290);  /* arcane violet */
--blade:        oklch(0.65 0.18 25);   /* hot steel red */
--ward:         oklch(0.70 0.10 240);  /* steel blue */
--parchment:    oklch(0.92 0.04 80);   /* UI cream */
--ink:          oklch(0.20 0.02 60);   /* deep brown */
--gradient-crown: linear-gradient(135deg, var(--crown), var(--crown-dim));
```

---

## 4. Lore Hooks (drop-in copy)

- **Login screen:** "Sign the Adventurer's Pact" *(replaces wallet sign-in copy)*
- **Username prompt:** "Choose your hero's name"
- **Claim button:** "Collect tithes" *(replaces "Claim Pearl")*
- **Upgrade keep:** "Petition the King" *(spends Royal Favor)*
- **Raid CTA:** "Raise a war-party"
- **Dungeon CTA:** "Delve the realm"
- **Forge:** "Reforge at the Anvil"
- **Salvage:** "Melt down for Crown Fragments"

---

## 5. Phaser Expansion Plan

The web app remains the **meta-layer** (auth, inventory, market, raids vs other players, idle accrual). Phaser 3 ships the **action-layer** for the activities that benefit from real-time visuals: **Dungeon Delves** and **Skirmishes**.

### 5.1 Stack

- **Phaser 3** (latest), TypeScript, Vite — embedded as a route: `src/routes/play/$realm.tsx` mounts a `<canvas>` into a React shell.
- **Asset pipeline:** Aseprite → spritesheets, Tiled → tilemaps, Howler.js for audio. Store under `src/game/assets/`.
- **Shared types:** `lib/modules/*` already exports the resolution logic (`resolveRaid`, `resolveHunt`). Phaser scenes call the **same server functions** (`raid-player`, `abyssal-hunt`) and play the **outcome** as animation. Server stays authoritative.

### 5.2 Deterministic playback

Server returns `{ seed, dodged, stealPercent, stolen, ... }`. Phaser uses the **same seed** through a seeded RNG (e.g. `seedrandom`) to drive the animation timeline — every hit, crit, and dodge is a function of the seed, so the visual outcome always matches the recorded `battle_logs` row. This makes battle replays trivial: re-feed the seed into the scene.

### 5.3 Scene structure

```
src/game/
├── boot.scene.ts          # preloader
├── town.scene.ts          # Aetheria hub overworld (optional)
├── delve.scene.ts         # dungeon run (one Realm)
│   ├── rooms/             # tiled chunks
│   ├── enemies/
│   └── boss/
├── skirmish.scene.ts      # PvP raid playback
├── ui/                    # HUD: HP, Mana, charges
└── lib/
    ├── rng.ts             # seedrandom wrapper
    ├── server-bridge.ts   # calls TanStack server fns
    └── playback.ts        # seed → animation timeline
```

### 5.4 Phased Phaser rollout

| Phase | Scope | Notes |
|---|---|---|
| **P1 — Skirmish replay** | Render existing raid outcomes as a 15-second animated duel | No new game state. Pure visual layer over `raid-player`. |
| **P2 — Dungeon Delve MVP** | One Realm (Mournwood), one boss, deterministic combat | Reuses `abyssal-hunt` event. Phaser plays the seed. |
| **P3 — Overworld hub** | Town scene linking Keep / Bazaar / Guild Hall to in-game NPCs | Optional — most players will still use the React UI. |
| **P4 — All six Realms** | Tilesets, enemies, bosses per Realm | Asset-heavy. Outsource art. |
| **P5 — Co-op delves** | Two adventurers in one Realm via WebSockets | Requires a small realtime layer in `/server`. |

---

## 6. Migration Checklist (web app only, no schema changes)

Renaming is **purely cosmetic** — DB fields stay (`pearl`, `biolumen`, `engineering`, `damage`, `defense`, …). Only touch the presentation layer:

1. **Label constants.** Create `src/lib/game/labels.ts` exporting `LABELS.currency = "Crown"`, etc. Components import from this file instead of hard-coding "PEARL" / "Strength". One switch flips the whole UI theme.
2. **Icons.** Replace lucide picks: `Swords` → `Sword`, `Shield` stays, `Sparkles` → `Sparkle`, add `Crown`, `Castle`, `Scroll`, `Goblet`.
3. **Color tokens.** Append the block in §3 to `src/styles.css`.
4. **Route page copy.** `/game/dashboard` becomes "Keep", etc. (file paths can stay — labels are user-facing only).
5. **Hero art.** Replace `src/assets/mareth-hero.jpg` with a fantasy cover (or keep both, key off a `theme` setting).
6. **Auth copy.** "Sign the Adventurer's Pact" on `/login`.
7. **Toast copy.** Map "Pearl" → "Crown", "Trench" → "Realm", "Hunt" → "Delve" in all `toast.success(...)` strings.

No event handlers, no `lib/events/*`, and no `lib/modules/*` formulas change. The whole revision is a **skin** — exactly what makes the Phaser expansion viable later: the backend is theme-agnostic.

---

## 7. Open Questions

1. Do we want the React UI to **dual-brand** (toggle between Mareth / Aetheria themes) or **fully replace** the Mareth skin?
2. Phaser bundle size: Phaser 3 is ~1MB gzip — okay to ship inside the TanStack app, or do we lazy-load the `/play/*` routes only on demand?
3. Co-op delves (Phase P5) need realtime — do we layer a Durable Object / Cloudflare WebSocket onto the existing Worker, or stand up a dedicated Node service?
4. Art direction: pixel-art (2D Aseprite, easier to source) vs vector (lighter download, fewer assets) for the Phaser layer?
