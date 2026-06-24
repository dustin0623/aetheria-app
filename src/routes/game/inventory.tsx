/**
 * Inventory hub — Aetheria-inspired.
 *
 * Top-right view switcher: Items / Chests / Shards / Potions (+ Logs link)
 * Each view has its own sub-tabs and tables.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import {
  GameShell,
  GhostButton,
  Panel,
  PrimaryButton,
  fmt,
} from "@/components/game/GameShell";
import { toast } from "sonner";
import { useDiver, useDiverActions } from "@/lib/game/store";
import type { BonusKey, SlotKey } from "@/lib/game/types";
import { SLOT_DISPLAY, BONUS_DISPLAY, BONUS_KEY_FROM_DISPLAY } from "@/lib/game/labels";
import imgTideFang from "@/assets/item-tide-fang.jpg";
import imgAbyssalDrifter from "@/assets/item-abyssal-drifter.jpg";
import imgPearlWard from "@/assets/item-pearl-ward.jpg";
import imgTidalCharm from "@/assets/item-tidal-charm.jpg";
import imgAbyssalSteed from "@/assets/item-abyssal-steed.jpg";
import imgPressureLance from "@/assets/item-pressure-lance.jpg";
import imgNautilusCrown from "@/assets/item-nautilus-crown.jpg";
import imgCurrentSkiff from "@/assets/item-current-skiff.jpg";

export const Route = createFileRoute("/game/inventory")({
  component: InventoryPage,
});

// ─── shared types ──────────────────────────────────────────────────────────
type Rarity = "Common" | "Uncommon" | "Rare" | "Epic" | "Legendary";
type ItemType = "Mount" | "Trident" | "Coral Armor" | "Avatar" | "Totem";

const RARITY_TONE: Record<Rarity, string> = {
  Common: "text-muted-foreground border-border/50",
  Uncommon: "text-glow border-glow/40",
  Rare: "text-sky-300 border-sky-400/40",
  Epic: "text-pearl border-pearl/40",
  Legendary: "text-coral border-coral/50",
};

const RARITY_BG: Record<Rarity, string> = {
  Common: "bg-muted-foreground/15 text-muted-foreground",
  Uncommon: "bg-glow/15 text-glow",
  Rare: "bg-sky-400/15 text-sky-300",
  Epic: "bg-pearl/15 text-pearl",
  Legendary: "bg-coral/15 text-coral",
};

// ─── demo data ──────────────────────────────────────────────────────────────
interface InvItem {
  id: string;
  name: string;
  image: string;
  description: string;
  edition: string;
  type: ItemType;
  rarity: Rarity;
  level: number;
  minted: { current: number; max: number };
  attribute: { label: string; value: string };
  equipped: boolean;
  forSale?: number;
}

const ITEMS: InvItem[] = [
  { id: "3119", name: "Crown Blade", image: imgTideFang, description: "Razor blade forged in the King's anvil, eager for first blood on the field.", edition: "Beta", type: "Trident", rarity: "Common", level: 2, minted: { current: 28, max: 10_000 }, attribute: { label: "Attack", value: "+3.3841" }, equipped: true },
  { id: "14097", name: "Wandering Knight", image: imgAbyssalDrifter, description: "Errant knight of the Frostmark Reach who rides between every keep and hold.", edition: "Beta", type: "Avatar", rarity: "Common", level: 1, minted: { current: 76, max: 10_000 }, attribute: { label: "Dodge", value: "+0.2216" }, equipped: true },
  { id: "14607", name: "Aegis Plate", image: imgPearlWard, description: "Royal chestplate inlaid with crown-steel scales that turn aside heavy blows.", edition: "Beta", type: "Coral Armor", rarity: "Common", level: 1, minted: { current: 239, max: 10_000 }, attribute: { label: "Defense", value: "+2.9010" }, equipped: true },
  { id: "14617", name: "Crown Sigil", image: imgTidalCharm, description: "Sealed sigil of the Sundered Crown that tips fortune in the bearer's favor.", edition: "Beta", type: "Totem", rarity: "Common", level: 2, minted: { current: 182, max: 10_000 }, attribute: { label: "Luck", value: "+0.1168" }, equipped: true },
  { id: "14634", name: "Royal Destrier", image: imgAbyssalSteed, description: "Barded warhorse of the royal stable, carrying riders across the long roads.", edition: "Beta", type: "Mount", rarity: "Common", level: 1, minted: { current: 181, max: 10_000 }, attribute: { label: "Attack", value: "+4.5021" }, equipped: true },
  { id: "12048", name: "Sunder Lance", image: imgPressureLance, description: "Rare cavalry lance that channels the weight of the charge into every thrust.", edition: "Beta", type: "Trident", rarity: "Rare", level: 12, minted: { current: 14, max: 1_000 }, attribute: { label: "Attack", value: "+18.4101" }, equipped: false, forSale: 3_500_000 },
  { id: "10001", name: "Sovereign Crown", image: imgNautilusCrown, description: "Legendary crown of the high monarchs, forged in golden filigree and old oaths.", edition: "Genesis", type: "Coral Armor", rarity: "Legendary", level: 35, minted: { current: 4, max: 100 }, attribute: { label: "Defense", value: "+24.7" }, equipped: false },
  { id: "9087", name: "Stormcaller Courser", image: imgCurrentSkiff, description: "Uncommon courser bred for the long roads, swift as a herald's pennant.", edition: "Beta", type: "Mount", rarity: "Uncommon", level: 6, minted: { current: 102, max: 5_000 }, attribute: { label: "Speed", value: "+6.21" }, equipped: false },
];

interface Chest { id: string; name: string; rarity: Rarity; drops: { rarity: Rarity; pct: number }[]; quantity: number; listPrice: number | null }
const CRATES: Chest[] = [
  { id: "c1", name: "Common Chest", rarity: "Common", drops: [{ rarity: "Common", pct: 90 }, { rarity: "Uncommon", pct: 9 }, { rarity: "Rare", pct: 0.75 }, { rarity: "Epic", pct: 0.2 }, { rarity: "Legendary", pct: 0.05 }], quantity: 4, listPrice: 500_000 },
  { id: "c2", name: "Uncommon Chest", rarity: "Uncommon", drops: [{ rarity: "Uncommon", pct: 95 }, { rarity: "Rare", pct: 4 }, { rarity: "Epic", pct: 0.9 }, { rarity: "Legendary", pct: 0.1 }], quantity: 1, listPrice: 1_000_000 },
  { id: "c3", name: "Rare Chest", rarity: "Rare", drops: [{ rarity: "Rare", pct: 95 }, { rarity: "Epic", pct: 4 }, { rarity: "Legendary", pct: 1 }], quantity: 0, listPrice: 2_000_000 },
];

interface Shard { name: string; rarity: Rarity; drops: { rarity: Rarity; pct: number }[]; quantity: number; required: number; unit: number | null }
const RELICS: Shard[] = [
  { name: "Common Shards", rarity: "Common", drops: [{ rarity: "Common", pct: 90 }, { rarity: "Uncommon", pct: 9 }, { rarity: "Rare", pct: 0.75 }, { rarity: "Epic", pct: 0.2 }, { rarity: "Legendary", pct: 0.05 }], quantity: 11.583, required: 100, unit: 1_000 },
  { name: "Uncommon Shards", rarity: "Uncommon", drops: [{ rarity: "Uncommon", pct: 95 }, { rarity: "Rare", pct: 4 }, { rarity: "Epic", pct: 0.9 }, { rarity: "Legendary", pct: 0.1 }], quantity: 6.972, required: 100, unit: 1_000 },
  { name: "Rare Shards", rarity: "Rare", drops: [{ rarity: "Rare", pct: 95 }, { rarity: "Epic", pct: 4 }, { rarity: "Legendary", pct: 1 }], quantity: 12.570, required: 100, unit: 1_000 },
  { name: "Epic Shards", rarity: "Epic", drops: [{ rarity: "Epic", pct: 98 }, { rarity: "Legendary", pct: 2 }], quantity: 1.390, required: 100, unit: null },
  { name: "Legendary Shards", rarity: "Legendary", drops: [{ rarity: "Legendary", pct: 100 }], quantity: 0.580, required: 100, unit: null },
];

const POTION_CATS = ["All", "Claim", "Attack", "Strike", "Current", "Strength", "Protection", "Focus", "Battle", "Impenetrable", "Overload", "Rage", "Rogue", "Fury"] as const;
interface Potion { name: string; category: (typeof POTION_CATS)[number]; quantity: number; unit: number | null; active: boolean }
const POTIONS: Potion[] = [
  { name: "Claim Potion", category: "Claim", quantity: 3, unit: 15_000, active: false },
  { name: "Attack Potion", category: "Attack", quantity: 5, unit: 12_000, active: true },
  { name: "Crit Surge", category: "Strike", quantity: 1, unit: 44_000, active: false },
  { name: "Dodge Veil", category: "Current", quantity: 0, unit: null, active: false },
];

const VIEWS = ["Items", "Chests", "Shards", "Potions"] as const;
type View = (typeof VIEWS)[number];

// ─── page ───────────────────────────────────────────────────────────────────
function InventoryPage() {
  const [view, setView] = useState<View>("Items");
  const diver = useDiver().snapshot;

  return (
    <GameShell hideSidebar>
      <div className="space-y-4">
        <Panel
          eyebrow="◆ Loadout"
          title={
            <span className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-md border border-border/60 bg-gradient-to-br from-glow/30 to-coral/30 font-display text-sm font-bold text-pearl">
                {diver.username[0]?.toUpperCase()}
              </span>
              <span>{diver.username}'s {view}</span>
            </span>
          }
          action={
            <div className="flex items-center gap-2">
              <Link
                to="/game/logs"
                className="rounded-md border border-border/60 bg-card/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:border-glow/60 hover:text-glow"
              >
                Logs ▾
              </Link>
              <div className="inline-flex rounded-md border border-border/60 bg-abyss-deep/60 p-1">
                {VIEWS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setView(v)}
                    className={`rounded px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                      view === v ? "bg-card text-glow" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          {view === "Items" && <ItemsView />}
          {view === "Chests" && <CratesView />}
          {view === "Shards" && <RelicsView />}
          {view === "Potions" && <PotionsView />}
        </Panel>
      </div>
    </GameShell>
  );
}

// ─── Items view ─────────────────────────────────────────────────────────────
const ITEM_TABS: ("All" | "Equipped" | ItemType | "For Sale")[] = [
  "All", "Equipped", "Mount", "Trident", "Coral Armor", "Avatar", "Totem", "For Sale",
];

/** Render the human label for a tab while keeping the internal value as the SlotKey. */
const tabLabel = (t: string) =>
  (SLOT_DISPLAY as Record<string, string>)[t] ?? t;

function ItemsView() {
  const [tab, setTab] = useState<(typeof ITEM_TABS)[number]>("All");
  const [search, setSearch] = useState("");
  const actions = useDiverActions();

  const filtered = useMemo(() => {
    return ITEMS.filter((it) => {
      if (tab === "Equipped" && !it.equipped) return false;
      if (tab === "For Sale" && !it.forSale) return false;
      if (tab !== "All" && tab !== "Equipped" && tab !== "For Sale" && it.type !== tab) return false;
      if (search && !`${it.name} ${it.id} ${it.attribute.value}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [tab, search]);

  return (
    <>
      <SubTabs tabs={ITEM_TABS} value={tab} onChange={setTab} renderLabel={tabLabel} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          type="text"
          placeholder="Search name / edition / rarity / level / attribute"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-[16rem] flex-1 rounded-md border border-border/60 bg-abyss-deep/60 px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-glow/60 focus:outline-none"
        />
        <GhostButton>Bulk Actions ▾</GhostButton>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[60rem] text-xs">
          <thead>
            <tr className="border-b border-border/40 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="px-3 py-2 font-semibold">Name</th>
              <th className="px-3 py-2 font-semibold">Edition</th>
              <th className="px-3 py-2 font-semibold">Type</th>
              <th className="px-3 py-2 font-semibold">Rarity</th>
              <th className="px-3 py-2 font-semibold">Minted</th>
              <th className="px-3 py-2 font-semibold">Attribute</th>
              <th className="px-3 py-2 font-semibold">For Sale</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((it) => (
              <tr key={it.id} className="border-b border-border/30 last:border-0 hover:bg-abyss-deep/40">
                <td className="px-3 py-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={it.image}
                      alt={it.name}
                      loading="lazy"
                      width={1024}
                      height={1024}
                      className="h-14 w-14 flex-none rounded-md border border-border/50 bg-abyss-deep/60 object-cover"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-foreground">
                        {it.name} <span className="text-[10px] text-glow">★ {it.level}</span>
                      </p>
                      <p className="text-[10px] text-muted-foreground">#{it.id}</p>
                      <p className="mt-0.5 max-w-[18rem] text-[11px] leading-snug text-muted-foreground">
                        {it.description}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-foreground">{it.edition}</td>
                <td className="px-3 py-3 text-foreground">{tabLabel(it.type)}</td>
                <td className="px-3 py-3">
                  <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${RARITY_BG[it.rarity]}`}>
                    {it.rarity}
                  </span>
                </td>
                <td className="px-3 py-3 tabular-nums text-muted-foreground">
                  {fmt(it.minted.current)} / {fmt(it.minted.max)}
                </td>
                <td className="px-3 py-3 text-glow">
                  {it.attribute.label}: <span className="font-semibold">{it.attribute.value}</span>
                </td>
                <td className="px-3 py-3 tabular-nums text-muted-foreground">
                  {it.forSale ? `${fmt(it.forSale)} CROWN` : "—"}
                </td>
                <td className="px-3 py-3 text-right">
                  {it.equipped ? (
                    <GhostButton>Equipped</GhostButton>
                  ) : (
                    <PrimaryButton
                      onClick={() => {
                        const r = actions.equip(it.type as SlotKey, {
                          id: it.id,
                          name: it.name,
                          rarity: it.rarity,
                          bonusKey: (BONUS_KEY_FROM_DISPLAY[it.attribute.label] ?? "Strength") as BonusKey,
                          bonus: it.attribute.value,
                        });
                        if (r.ok) toast.success(r.message);
                        else toast.error(r.message);
                      }}
                    >
                      Equip
                    </PrimaryButton>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-12 text-center text-sm text-muted-foreground">No items match your filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ─── Chests view ────────────────────────────────────────────────────────────
const CRATE_RARITIES = ["All", "Common", "Uncommon", "Rare", "Epic", "Legendary"] as const;

function CratesView() {
  const [tab, setTab] = useState<(typeof CRATE_RARITIES)[number]>("All");
  const filtered = tab === "All" ? CRATES : CRATES.filter((c) => c.rarity === tab);

  return (
    <>
      <SubTabs tabs={CRATE_RARITIES} value={tab} onChange={setTab} />
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <PrimaryButton>Mint Chests</PrimaryButton>
        <GhostButton>Check Market</GhostButton>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[48rem] text-xs">
          <thead>
            <tr className="border-b border-border/40 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="px-3 py-2 font-semibold">Name</th>
              <th className="px-3 py-2 font-semibold">Rarity</th>
              <th className="px-3 py-2 font-semibold">Drop Rates</th>
              <th className="px-3 py-2 text-right font-semibold">Quantity</th>
              <th className="px-3 py-2 text-right font-semibold">List Price</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((c) => (
              <tr key={c.id} className="border-b border-border/30 last:border-0 hover:bg-abyss-deep/40">
                <td className="px-3 py-3 font-display text-sm font-semibold text-foreground">{c.name}</td>
                <td className="px-3 py-3">
                  <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${RARITY_BG[c.rarity]}`}>{c.rarity}</span>
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {c.drops.map((d) => (
                      <span key={d.rarity} className={`text-[10px] ${RARITY_TONE[d.rarity]} rounded border px-1.5 py-0.5`}>
                        {d.rarity.toUpperCase()}: {d.pct}%
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-foreground">{c.quantity}</td>
                <td className="px-3 py-3 text-right tabular-nums text-pearl">{c.listPrice ? `${fmt(c.listPrice)} CROWN` : "—"}</td>
                <td className="px-3 py-3 text-right">
                  <PrimaryButton>Open</PrimaryButton>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-12 text-center text-sm text-muted-foreground">No chests yet — mint or buy some.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ─── Shards view ────────────────────────────────────────────────────────────
function RelicsView() {
  const [tab, setTab] = useState<(typeof CRATE_RARITIES)[number]>("All");
  const filtered = tab === "All" ? RELICS : RELICS.filter((r) => r.rarity === tab);

  return (
    <>
      <SubTabs tabs={CRATE_RARITIES} value={tab} onChange={setTab} />
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <GhostButton>Check Market</GhostButton>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[60rem] text-xs">
          <thead>
            <tr className="border-b border-border/40 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="px-3 py-2 font-semibold">Name</th>
              <th className="px-3 py-2 font-semibold">Rarity</th>
              <th className="px-3 py-2 font-semibold">Drop Rates</th>
              <th className="px-3 py-2 text-right font-semibold">Quantity</th>
              <th className="px-3 py-2 text-right font-semibold">Unit Price</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const pct = Math.min(100, (r.quantity / r.required) * 100);
              return (
                <tr key={r.name} className="border-b border-border/30 last:border-0 hover:bg-abyss-deep/40">
                  <td className="px-3 py-3">
                    <p className="font-display text-sm font-semibold text-foreground">{r.name}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      Combine {r.required} shards → 1 chest of the same rarity.
                    </p>
                    <div className="mt-1.5 h-1 w-40 overflow-hidden rounded-full bg-abyss-deep/80">
                      <div className="h-full bg-glow" style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${RARITY_BG[r.rarity]}`}>{r.rarity}</span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {r.drops.map((d) => (
                        <span key={d.rarity} className={`text-[10px] ${RARITY_TONE[d.rarity]} rounded border px-1.5 py-0.5`}>
                          {d.rarity.toUpperCase()}: {d.pct}%
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-foreground">{r.quantity.toFixed(3)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-pearl">{r.unit ? `${fmt(r.unit)} CROWN` : "—"}</td>
                  <td className="px-3 py-3 text-right">
                    <GhostButton>Forge</GhostButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ─── Potions view ───────────────────────────────────────────────────────────
function PotionsView() {
  const [tab, setTab] = useState<(typeof POTION_CATS)[number]>("All");
  const filtered = tab === "All" ? POTIONS : POTIONS.filter((p) => p.category === tab);

  return (
    <>
      <SubTabs tabs={POTION_CATS} value={tab} onChange={setTab} />
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <GhostButton>Check Market</GhostButton>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[48rem] text-xs">
          <thead>
            <tr className="border-b border-border/40 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="px-3 py-2 font-semibold">Name</th>
              <th className="px-3 py-2 font-semibold">Active</th>
              <th className="px-3 py-2 text-right font-semibold">Quantity</th>
              <th className="px-3 py-2 text-right font-semibold">Unit Price</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.name} className="border-b border-border/30 last:border-0 hover:bg-abyss-deep/40">
                <td className="px-3 py-3 font-display text-sm font-semibold text-foreground">{p.name}</td>
                <td className="px-3 py-3">
                  {p.active ? (
                    <span className="rounded bg-glow/15 px-2 py-0.5 text-[10px] font-bold uppercase text-glow">Active</span>
                  ) : (
                    <span className="text-[10px] text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-foreground">{p.quantity}</td>
                <td className="px-3 py-3 text-right tabular-nums text-pearl">{p.unit ? `${fmt(p.unit)} CROWN` : "—"}</td>
                <td className="px-3 py-3 text-right">
                  {p.quantity > 0 ? (
                    p.active ? <GhostButton>Stop</GhostButton> : <PrimaryButton>Use</PrimaryButton>
                  ) : (
                    <GhostButton>Get</GhostButton>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={5} className="px-3 py-12 text-center text-sm text-muted-foreground">No potions in this category.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ─── shared sub-tabs ────────────────────────────────────────────────────────
function SubTabs<T extends string>({
  tabs,
  value,
  onChange,
  renderLabel,
}: {
  tabs: readonly T[];
  value: T;
  onChange: (t: T) => void;
  renderLabel?: (t: T) => string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-border/40 pb-3">
      {tabs.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          className={`rounded px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition ${
            value === t ? "bg-card text-glow border-b-2 border-glow" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {renderLabel ? renderLabel(t) : t}
        </button>
      ))}
    </div>
  );
}
