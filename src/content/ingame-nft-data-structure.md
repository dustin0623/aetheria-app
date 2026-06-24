# In-Game NFTs — Data Structure

> **Scope:** This document describes how "NFTs" (crates, items, relics, consumables) are stored and tracked **inside our own MongoDB**. These are *off-chain, database-backed game assets* — **not** Solana SPL tokens, Metaplex NFTs, or any on-chain artifact. The only on-chain thing in this project is the SPL token used for the login gate (`TOKEN_CONTRACT_ADDRESS` + `TOKEN_MINIMUM`).
>
> The design is adapted from the TerraCore smart contract (`reference/TerraCore-Smart-Contract/services/nft/lib/*`) and the mechanics in `src/content/terracore-docs.md`, but stripped of all Hive/Hive-Engine blockchain coupling. Ownership, transfers, equips, salvage, and forging all happen as MongoDB writes — no chain involved.

---

## 1. Asset Types

We track four families of in-game assets. Every asset is owned by a `players.wallet` (the Solana wallet address that authenticated via the JWT cookie flow). Ownership is just a field on the document — no token contract, no mint.

| Family | What it is | Purpose |
|---|---|---|
| **Crate** | Unopened loot box of a given rarity | Opens into one Item |
| **Item** | Equippable gear (weapon/armor/ship/special/avatar) with attributes | Boosts player stats when equipped; can be salvaged or forged |
| **Relic** | Stackable currency-like reward of a rarity tier | Quest output; later used as crafting input |
| **Consumable** | Stackable one-shot effect (protection, focus, etc.) | Temporary combat modifiers |

All four live in their own collection. Items are unique documents (one per `item_number`); crates/relics/consumables are stackable (`{ owner, kind, rarity } → count`).

---

## 2. Rarities & Slots (shared enums)

```ts
// lib/modules/nft/types.ts
export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export type ItemSlot = "weapon" | "armor" | "ship" | "special" | "avatar";

export type AttributeKey =
  | "damage" | "defense" | "engineering"
  | "dodge"  | "crit"    | "luck";

export type Attributes = Record<AttributeKey, number>;
```

`rarity_index` is derived from rarity and controls how many attributes an item rolls:

| Rarity     | rarity_index | # attributes |
|------------|--------------|--------------|
| common     | 1 | 1 |
| uncommon   | 2 | 2 |
| rare       | 3 | 3 |
| epic       | 4 or 5 (50/50 roll) | 4 or 5 |
| legendary  | 6 | 6 (all) |

---

## 3. Collections

All collections live in the same Mongo database as `players`. Names use snake_case to match TerraCore's existing naming.

### 3.1 `item_templates`

Static catalog of every possible item. **Seed once**, never written by the game loop. The roll in `open_crate` picks an `id` from one of five numeric ranges (one per slot) and joins to this collection for `name` / `image` / `max_supply`.

```ts
{
  _id: ObjectId,
  id: number,              // unique template id (0–43 avatar, 1000–1012 armor, 2000–2019 weapon, 3000–3014 special, 4000–4016 ship)
  slot: ItemSlot,          // derived from the id range
  name: string,
  description: string,
  image: string,           // CDN URL
  edition: number,         // catalog version
  max_supply: number,      // hard cap on total prints
}
```

Indexes: `{ id: 1 }` unique, `{ slot: 1 }`.

### 3.2 `items` (the actual minted gear)

One document per minted item. This is the canonical "NFT" — it has a unique serial (`item_number`), an owner, attributes rolled at mint, and equip/salvage/list state.

```ts
{
  _id: ObjectId,
  item_number: number,     // globally unique serial, assigned from item_counters
  template_id: number,     // → item_templates.id
  owner: string,           // player wallet (lowercase base58)
  slot: ItemSlot,
  rarity: Rarity,
  print: number,           // Nth print of this template (1..max_supply)
  level: number,           // forge level, starts at 1
  attributes: Attributes,  // rolled at mint, scaled by forging
  equipped: boolean,       // mirrored from players.equipment for fast queries
  salvaged: boolean,       // soft-delete; once true the item is gone
  market: {                // marketplace state (see 3.5)
    listed: boolean,
    price: number | null,  // in $SCRAP (in-game soft currency)
    listed_at: Date | null,
  },
  minted_at: Date,
  updated_at: Date,
  version: number,         // optimistic concurrency
}
```

Indexes:
- `{ item_number: 1 }` unique
- `{ owner: 1, equipped: 1 }`
- `{ owner: 1, slot: 1, salvaged: 1 }`
- `{ "market.listed": 1, rarity: 1 }`

### 3.3 `crates`, `relics`, `consumables` (stackables)

These are stackable — a player has *N* common crates, not *N* individual crate documents. One row per `(owner, kind, rarity)` triple, with a `count`.

```ts
// crates
{
  owner: string,
  rarity: Rarity,
  count: number,
  updated_at: Date,
}

// relics
{
  owner: string,
  rarity: Rarity,
  count: number,
  updated_at: Date,
}

// consumables
{
  owner: string,
  kind: "protection" | "focus" | "attack" | "claim" | "crit"
      | "damage" | "dodge" | "rage" | "impenetrable" | "overload"
      | "rogue" | "battle" | "fury",
  count: number,
  // For timed effects (protection/focus) we track active uses on the player doc, not here.
  updated_at: Date,
}
```

Indexes (each collection): unique compound on `{ owner, rarity }` (or `{ owner, kind }` for consumables).

Writes always use `findOneAndUpdate({ owner, rarity }, { $inc: { count } }, { upsert: true })`. A row with `count: 0` is allowed; never delete on decrement so we don't race the upsert.

### 3.4 `item_counters`

Single-document sequence generator for `items.item_number`.

```ts
{ _id: "items", next: number }
```

Mint flow: `findOneAndUpdate({ _id: "items" }, { $inc: { next: 1 } }, { returnDocument: "after", upsert: true })` returns the new `item_number`. This is atomic and survives concurrent mints.

### 3.5 `market_listings` + `market_logs`

Listings are denormalised onto `items.market` for fast item queries, but we also keep a dedicated collection for marketplace browsing and history.

```ts
// market_listings
{
  _id: ObjectId,
  item_number: number,     // → items.item_number
  seller: string,
  price: number,           // in $SCRAP
  listed_at: Date,
  rarity: Rarity,
  slot: ItemSlot,
}

// market_logs
{
  _id: ObjectId,
  item_number: number,
  action: "list" | "delist" | "purchase",
  seller: string,
  buyer: string | null,
  price: number,
  fee: number,             // 5% total (2.5% game + 2.5% market)
  at: Date,
}
```

Indexes: `{ item_number: 1 }` on both, `{ rarity: 1, price: 1 }` on listings, `{ action: 1, at: -1 }` on logs.

---

## 4. Player document — equipment & consumable state

The `players` collection gets two new fields. Item ownership is *not* duplicated here — `items.owner` is the source of truth. Only the currently-equipped item per slot and active consumable timers live on the player doc, so combat can read a single document.

```ts
// added to players
equipment: {
  weapon:  EquippedRef | null,
  armor:   EquippedRef | null,
  ship:    EquippedRef | null,
  special: EquippedRef | null,
  avatar:  EquippedRef | null,
},
consumables_active: {
  protection_until: Date | null,   // 24h window
  focus_charges: number,           // bypasses dodge + damage>=defense gate
},

type EquippedRef = {
  item_number: number,
  rarity: Rarity,
  level: number,
  attributes: Attributes,           // snapshot for fast stat resolution
}
```

When an item is equipped/forged/unequipped, we update both `items` and the matching `equipment[slot]` snapshot in the same write batch so the player doc never goes stale.

---

## 5. Mint, Open, Equip, Salvage, Forge — write paths

All randomness flows through a seeded RNG (see `reference/TerraCore-Smart-Contract/shared/rng.js`). For our (non-blockchain) deploy, the seed source becomes:

```
seed = `${playerWallet}@${actionId}@${serverEntropy}`
```

where `actionId` is a per-request UUID and `serverEntropy` is a per-process secret. This is reproducible (we store the seed on the resulting document) but no longer publicly verifiable — which is fine, since we aren't anchoring to a chain.

### 5.1 Mint an item (open crate)

1. Decrement the crate stack: `crates.findOneAndUpdate({ owner, rarity, count: { $gt: 0 } }, { $inc: { count: -1 } })`. If `null`, abort.
2. Roll `slot` (uniform over 5), template `id` (uniform over that slot's range), and `rarity` via `rollItemRarity` (`reference/TerraCore-Smart-Contract/services/nft/lib/crate-loot.js`).
3. Look up the template; if `prints_so_far >= max_supply` for that template, reroll (max depth 5).
4. Roll attributes with `rollItemAttributes`. If `att_count < rarity_index`, reroll.
5. Reserve `item_number` from `item_counters`.
6. Insert into `items` with `equipped: false`, `salvaged: false`, `market.listed: false`.

### 5.2 Equip / unequip

- Equip: ensure item is owned, not listed, not salvaged. If a slot is already equipped, unequip first. Update `items.equipped` and `players.equipment[slot]` in one batched write.
- Unequip: clear `players.equipment[slot]` and set `items.equipped: false`.

### 5.3 Salvage

```ts
flux = attributes.damage/2 + attributes.defense/2
     + attributes.engineering*5 + attributes.dodge*5
     + attributes.crit*5 + attributes.luck*10;
```

Set `items.salvaged: true`, clear from `players.equipment` if equipped, credit `flux` to the player's $FLUX balance.

### 5.4 Forge

Cost: `salvageValue(attributes) * 0.0498 * level` $FLUX (verbatim from TerraCore).

Effect: multiply every attribute by `1.05`, `level += 1`, refresh `players.equipment[slot]` snapshot if equipped.

---

## 6. Soft currencies (NOT NFTs, but adjacent)

$SCRAP and $FLUX in our build are **integer fields on the `players` document**, not tokens. There is no on-chain mint/burn — "burn" means we `$inc` the player balance downward, "mint" means we `$inc` it upward.

```ts
// added to players
balances: {
  scrap: number,     // soft cap = stash_size; raids steal from this
  flux:  number,     // boss-fight & forge fuel
}
```

We can swap this for a real Solana SPL flow later; for now the schema deliberately keeps them off-chain to match the "no deposits/withdrawals yet" scope.

---

## 7. Index summary (copy into the migration)

```
items:            { item_number: 1 } unique
                  { owner: 1, equipped: 1 }
                  { owner: 1, slot: 1, salvaged: 1 }
                  { "market.listed": 1, rarity: 1 }
item_templates:   { id: 1 } unique, { slot: 1 }
crates:           { owner: 1, rarity: 1 } unique
relics:           { owner: 1, rarity: 1 } unique
consumables:      { owner: 1, kind: 1 } unique
market_listings:  { item_number: 1 } unique, { rarity: 1, price: 1 }
market_logs:      { item_number: 1 }, { action: 1, at: -1 }
item_counters:    { _id: 1 } (single doc)
```

---

## 8. What this is **not**

- Not Solana NFTs. We will not mint Metaplex assets, Token2022 NFTs, or compressed NFTs for items.
- Not on-chain. No item action touches the chain. The only chain RPC call in the project remains the pre-login balance check against `TOKEN_CONTRACT_ADDRESS`.
- Not transferable outside the game. Trading happens through the in-game marketplace collection above; there is no wallet-to-wallet transfer surface.

If we ever want real NFTs later, the migration path is: keep `items` as the off-chain ledger, add a nullable `mint_address` field, and back-mint on demand. Schema does not need to change today.
