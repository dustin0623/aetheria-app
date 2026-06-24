/**
 * Market — Terracore-inspired item marketplace (CROWN-only pricing).
 *
 * Top right: Logs link + Items / Crates / Relics / Potions tab switcher.
 * Sub-tabs (Items view): All / Mount / Weapon / Armor / Avatar / Special.
 * Filter row: smart filter / search / sort field / direction.
 * Rarity chips + Recently-listed / Compare-to-equipped toggles.
 * Listings table renders price in CROWN with ≈ USD underneath.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { GameShell, Panel, PrimaryButton, fmt } from "@/components/game/GameShell";
import { toast } from "sonner";
import { useDiver, useDiverActions } from "@/lib/game/store";
import type { SlotKey, BonusKey } from "@/lib/game/types";
import imgTidefin from "@/assets/item-tidefin-greaves.jpg";
import imgDeepsight from "@/assets/item-deepsight-diver.jpg";
import imgBrine from "@/assets/item-brine-caster.jpg";
import imgReefTinkerer from "@/assets/item-reef-tinkerer.jpg";
import imgSkuttle from "@/assets/item-water-skuttle.jpg";
import imgLeviathan from "@/assets/item-leviathan-cutter.jpg";
import imgPressure from "@/assets/item-pressure-lance.jpg";

export const Route = createFileRoute("/game/market")({
  component: MarketPage,
});

type Rarity = "Common" | "Uncommon" | "Rare" | "Epic" | "Legendary";
type ItemType = "Mount" | "Weapon" | "Armor" | "Avatar" | "Special";
type TopTab = "Items" | "Crates" | "Relics" | "Potions";
type SortField = "price" | "damage" | "defense" | "engineering" | "crit" | "dodge" | "luck";
type SortDir = "asc" | "desc";

const TYPE_TO_SLOT: Record<ItemType, SlotKey> = {
  Mount: "Mount",
  Weapon: "Trident",
  Armor: "Coral Armor",
  Avatar: "Avatar",
  Special: "Totem",
};
const SLOT_TO_BONUS: Record<SlotKey, BonusKey> = {
  Avatar: "Current",
  Trident: "Strength",
  "Coral Armor": "Shell",
  Mount: "Strength",
  Totem: "Fortune",
};

interface Listing {
  id: string;
  name: string;
  image: string;
  description: string;
  edition: string;
  type: ItemType;
  rarity: Rarity;
  minted: { current: number; max: number };
  attrLabel: BonusKey | "Damage" | "Crit" | "Eng" | "Speed";
  attrValue: number;
  biolumen: number;
  seller: string;
  listedAgo: string;
  recent: boolean; // listed in last 5d
  pricePearl: number;
  priceUsd: number;
}

const LISTINGS: Listing[] = [
  { id: "14438", name: "Tidefin Greaves", image: imgTidefin, description: "Reinforced abyssal leg plating with finned blades that cut through deep currents.", edition: "Beta", type: "Armor", rarity: "Common", minted: { current: 209, max: 10000 }, attrLabel: "Shell", attrValue: 4.79, biolumen: 2.395, seller: "bobaphet", listedAgo: "2 mo ago", recent: false, pricePearl: 250_530, priceUsd: 2.42 },
  { id: "14548", name: "Deepsight Diver", image: imgDeepsight, description: "Bioluminescent visor avatar trained to spot pearls in the blackest trenches.", edition: "Beta", type: "Avatar", rarity: "Common", minted: { current: 57, max: 10000 }, attrLabel: "Eng", attrValue: 0.62, biolumen: 3.081, seller: "c0ff33a", listedAgo: "12 d ago", recent: false, pricePearl: 300_630, priceUsd: 2.90 },
  { id: "14628", name: "Brine Caster", image: imgBrine, description: "Crystal-charged harpoon rifle that fires shards of compressed brine.", edition: "Beta", type: "Weapon", rarity: "Common", minted: { current: 158, max: 10000 }, attrLabel: "Damage", attrValue: 9.26, biolumen: 4.631, seller: "c0ff33a", listedAgo: "3 d ago", recent: true, pricePearl: 300_630, priceUsd: 2.90 },
  { id: "14659", name: "Brine Caster", image: imgBrine, description: "Crystal-charged harpoon rifle that fires shards of compressed brine.", edition: "Beta", type: "Weapon", rarity: "Common", minted: { current: 161, max: 10000 }, attrLabel: "Damage", attrValue: 8.51, biolumen: 4.254, seller: "c0ff33a", listedAgo: "5 d ago", recent: true, pricePearl: 300_630, priceUsd: 2.90 },
  { id: "2334", name: "Reef Tinkerer", image: imgReefTinkerer, description: "Inventor diver avatar tuned for salvage runs and on-the-fly gear repairs.", edition: "Beta", type: "Avatar", rarity: "Common", minted: { current: 11, max: 10000 }, attrLabel: "Damage", attrValue: 4.23, biolumen: 2.118, seller: "condeas", listedAgo: "2 y ago", recent: false, pricePearl: 501_050, priceUsd: 4.84 },
  { id: "14579", name: "Water Skuttle", image: imgSkuttle, description: "Mechanical crab companion with a pearl core that scuttles loot back to you.", edition: "Beta", type: "Special", rarity: "Uncommon", minted: { current: 191, max: 10000 }, attrLabel: "Damage", attrValue: 6.78, biolumen: 5.873, seller: "c0ff33a", listedAgo: "1 d ago", recent: true, pricePearl: 526_100, priceUsd: 5.08 },
  { id: "11464", name: "Leviathan Drake", image: imgLeviathan, description: "Colossal orca-leviathan mount, bonded to its rider through bioluminescent song.", edition: "Genesis", type: "Mount", rarity: "Rare", minted: { current: 188, max: 1000 }, attrLabel: "Speed", attrValue: 12.4, biolumen: 9.21, seller: "edsulivan", listedAgo: "1 mo ago", recent: false, pricePearl: 1_748_900, priceUsd: 16.85 },
  { id: "11203", name: "Pressure Lance", image: imgPressure, description: "Epic abyssal spear that channels crushing trench pressure into every strike.", edition: "Beta", type: "Weapon", rarity: "Epic", minted: { current: 12, max: 500 }, attrLabel: "Damage", attrValue: 18.4, biolumen: 12.45, seller: "acidyo", listedAgo: "3 d ago", recent: true, pricePearl: 4_460_100, priceUsd: 43.01 },
];

const TOP_TABS: TopTab[] = ["Items", "Crates", "Relics", "Potions"];
const TYPE_TABS: ("All" | ItemType)[] = ["All", "Mount", "Weapon", "Armor", "Avatar", "Special"];
const RARITIES: Rarity[] = ["Common", "Uncommon", "Rare", "Epic", "Legendary"];

const RARITY_TONE: Record<Rarity, string> = {
  Common: "text-muted-foreground border-border/50",
  Uncommon: "text-glow border-glow/40",
  Rare: "text-sky-300 border-sky-400/40",
  Epic: "text-pearl border-pearl/40",
  Legendary: "text-coral border-coral/50",
};

const RARITY_PILL: Record<Rarity, string> = {
  Common: "bg-muted-foreground/15 text-muted-foreground",
  Uncommon: "bg-glow/15 text-glow",
  Rare: "bg-sky-400/15 text-sky-300",
  Epic: "bg-pearl/15 text-pearl",
  Legendary: "bg-coral/15 text-coral",
};

function MarketPage() {
  const [topTab, setTopTab] = useState<TopTab>("Items");
  const [typeTab, setTypeTab] = useState<(typeof TYPE_TABS)[number]>("All");
  const [rarity, setRarity] = useState<Rarity | null>(null);
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("price");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [recentOnly, setRecentOnly] = useState(false);
  const [smartFilter, setSmartFilter] = useState(false);
  const view = useDiver();
  const actions = useDiverActions();

  function buy(it: Listing) {
    const r = actions.spendPearl(it.pricePearl, `Bought ${it.name} #${it.id}`);
    if (!r.ok) {
      toast.error(r.message);
      return;
    }
    const slot = TYPE_TO_SLOT[it.type];
    actions.equip(slot, {
      id: it.id,
      name: it.name,
      rarity: it.rarity,
      bonusKey: SLOT_TO_BONUS[slot],
      bonus: `+${it.attrValue.toFixed(2)}`,
    });
    toast.success(`Bought & equipped ${it.name}`);
  }

  const filtered = useMemo(() => {
    const rows = LISTINGS.filter((it) => {
      if (typeTab !== "All" && it.type !== typeTab) return false;
      if (rarity && it.rarity !== rarity) return false;
      if (recentOnly && !it.recent) return false;
      if (search && !`${it.name} ${it.id} ${it.attrLabel}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
    rows.sort((a, b) => {
      const av = sortField === "price" ? a.pricePearl : a.attrValue;
      const bv = sortField === "price" ? b.pricePearl : b.attrValue;
      return sortDir === "asc" ? av - bv : bv - av;
    });
    return rows;
  }, [typeTab, rarity, search, sortField, sortDir, recentOnly]);

  return (
    <GameShell hideSidebar>
      <div className="space-y-4">
        <Panel
          eyebrow="◆ Marketplace"
          title="Market"
          action={
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-pearl/40 bg-pearl/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-pearl">
                {fmt(view.raw.pearlBalance)} CROWN
              </span>
              <Link
                to="/game/logs"
                className="rounded-md border border-border/60 bg-card/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:border-glow/60 hover:text-glow"
              >
                Logs ▾
              </Link>
              <div className="inline-flex rounded-md border border-border/60 bg-abyss-deep/60 p-1">
                {TOP_TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTopTab(t)}
                    className={`rounded px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                      topTab === t ? "bg-card text-glow" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          {topTab === "Items" ? (
            <>
              {/* Type sub-tabs */}
              <div className="flex flex-wrap items-center gap-4 border-b border-border/40 pb-3">
                {TYPE_TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeTab(t)}
                    className={`pb-1 text-xs font-semibold uppercase tracking-wider transition ${
                      typeTab === t
                        ? "border-b-2 border-glow text-glow"
                        : "border-b-2 border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {/* Filter row */}
              <div className="mt-3 grid gap-2 lg:grid-cols-[auto_1fr_auto_auto]">
                <button
                  type="button"
                  onClick={() => setSmartFilter((v) => !v)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition ${
                    smartFilter
                      ? "border-glow/60 bg-glow/10 text-glow"
                      : "border-border/60 bg-abyss-deep/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Smart filter
                </button>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search name / edition / level / attribute"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-md border border-border/60 bg-abyss-deep/60 px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-glow/60 focus:outline-none"
                  />
                </div>
                <select
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as SortField)}
                  className="rounded-md border border-border/60 bg-abyss-deep/60 px-3 py-1.5 text-xs text-foreground focus:border-glow/60 focus:outline-none"
                >
                  <option value="price">Price</option>
                  <option value="damage">Damage</option>
                  <option value="defense">Defense</option>
                  <option value="engineering">Engineering</option>
                  <option value="crit">Crit. Hit</option>
                  <option value="dodge">Dodge</option>
                  <option value="luck">Luck</option>
                </select>
                <select
                  value={sortDir}
                  onChange={(e) => setSortDir(e.target.value as SortDir)}
                  className="rounded-md border border-border/60 bg-abyss-deep/60 px-3 py-1.5 text-xs text-foreground focus:border-glow/60 focus:outline-none"
                >
                  <option value="asc">Asc</option>
                  <option value="desc">Desc</option>
                </select>
              </div>

              {/* Rarity + toggles row */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Rarity</span>
                  {RARITIES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRarity(rarity === r ? null : r)}
                      className={`rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                        rarity === r ? RARITY_TONE[r] + " bg-card/60" : "border-border/40 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={recentOnly}
                      onChange={(e) => setRecentOnly(e.target.checked)}
                      className="accent-glow"
                    />
                    Recently Listed (5d)
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" className="accent-glow" />
                    Compare to equipped
                  </label>
                </div>
              </div>
            </>
          ) : (
            <p className="py-6 text-center text-xs text-muted-foreground">
              {topTab} listings coming soon.
            </p>
          )}
        </Panel>

        {topTab === "Items" && (
          <div className="overflow-x-auto rounded-lg border border-border/60 bg-card/70">
            <table className="w-full min-w-[64rem] text-xs">
              <thead>
                <tr className="border-b border-border/40 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">Name</th>
                  <th className="px-3 py-2 font-semibold">Edition</th>
                  <th className="px-3 py-2 font-semibold">Type</th>
                  <th className="px-3 py-2 font-semibold">Rarity</th>
                  <th className="px-3 py-2 font-semibold">Minted</th>
                  <th className="px-3 py-2 font-semibold">Attributes</th>
                  <th className="px-3 py-2 font-semibold">Seller</th>
                  <th className="px-3 py-2 text-right font-semibold">Price</th>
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
                            {it.name} <span className="text-[10px] text-muted-foreground">#{it.id}</span>
                          </p>
                          <p className="mt-0.5 max-w-[18rem] text-[11px] leading-snug text-muted-foreground">
                            {it.description}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded border border-border/50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                        {it.edition}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded border border-border/50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                        {it.type}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${RARITY_PILL[it.rarity]}`}>
                        {it.rarity}
                      </span>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-muted-foreground">
                      {fmt(it.minted.current)} of <br />
                      <span className="text-[10px]">{fmt(it.minted.max)}</span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-foreground">
                        {it.attrLabel}: <span className="font-semibold text-glow">+{it.attrValue.toFixed(4)}</span>
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        MANA: <span className="text-glow">~{it.biolumen.toFixed(3)}</span>
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-foreground">{it.seller}</p>
                      <p className="text-[10px] text-muted-foreground">{it.listedAgo}</p>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      <p className="font-display text-sm font-bold text-pearl">{fmt(it.pricePearl)} <span className="text-[10px]">CROWN</span></p>
                      <p className="text-[10px] text-muted-foreground">~${it.priceUsd.toFixed(2)} USD</p>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <PrimaryButton onClick={() => buy(it)}>Buy</PrimaryButton>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-3 py-12 text-center text-sm text-muted-foreground">
                      No listings match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </GameShell>
  );
}
