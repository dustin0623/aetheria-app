"use client";

/**
 * Logs hub — Aetheria-inspired.
 *
 * Tabs: Battle / Claim / Chest / Item / Forge / Salvage / Market
 * Each tab renders its own summary header + paginated record table.
 */
import { useState, type ReactNode } from "react";

import {
  GameShell,
  GhostButton,
  Panel,
  StatPill,
} from "@/components/game/GameShell";
import { useDiver, useGameLog } from "@/lib/game/store";

const TABS = ["Recent", "Battle", "Claim", "Chest", "Item", "Forge", "Salvage", "Market", "Boss", "Quest"] as const;
type Tab = (typeof TABS)[number];

export default function LogsPage() {
  const [tab, setTab] = useState<Tab>("Recent");
  const diver = useDiver().snapshot;

  return (
    <GameShell hideSidebar>
      <div className="space-y-4">
        <Panel
          eyebrow="◆ Activity"
          title={`${diver.username}'s Logs`}
          action={
            <div className="flex flex-wrap items-center gap-1 rounded-md border border-border/60 bg-abyss-deep/60 p-1">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                    tab === t ? "bg-card text-glow" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          }
        >
          {tab === "Recent" && <RecentLogs />}
          {tab === "Battle" && <BattleLogs />}
          {tab === "Claim" && <ClaimLogs />}
          {tab === "Chest" && <CrateLogs />}
          {tab === "Item" && <ItemLogs />}
          {tab === "Forge" && <ForgeLogs />}
          {tab === "Salvage" && <SalvageLogs />}
          {tab === "Market" && <MarketLogs />}
          {tab === "Boss" && <BossLogs />}
          {tab === "Quest" && <QuestLogs />}
        </Panel>
      </div>
    </GameShell>
  );
}

// ─── Recent (live activity from this session) ───────────────────────────────
function timeAgo(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const KIND_TONE: Record<string, "glow" | "coral" | "muted"> = {
  battle: "coral",
  hunt: "glow",
  mining: "glow",
  market: "muted",
  system: "muted",
};

function RecentLogs() {
  const { log } = useGameLog();
  return (
    <RecordTable
      eyebrow="Your recent actions"
      columns={["Event", "Detail", "When", "CROWN"]}
      rows={log.map((e, i) => [
        <Status key={i} tone={KIND_TONE[e.kind] ?? "muted"}>
          {e.kind.charAt(0).toUpperCase() + e.kind.slice(1)}
        </Status>,
        <span key={`d-${i}`} className="text-foreground">
          {e.text}
          {e.detail ? <span className="ml-1 text-muted-foreground">({e.detail})</span> : null}
        </span>,
        <span key={`w-${i}`} className="text-muted-foreground">{timeAgo(e.ts)}</span>,
        <span
          key={`a-${i}`}
          className={`tabular-nums font-semibold ${
            e.amount == null ? "text-muted-foreground" : e.amount >= 0 ? "text-glow" : "text-coral"
          }`}
        >
          {e.amount == null ? "—" : `${e.amount >= 0 ? "+" : ""}${e.amount.toLocaleString()}`}
        </span>,
      ])}
    />
  );
}

// ─── Battle ────────────────────────────────────────────────────────────────
function BattleLogs() {
  const wins = [
    { target: "khangthecat", attacks: 10, pearl: 4497.721 },
    { target: "xylliana", attacks: 6, pearl: 3282.649 },
    { target: "obiwon1972", attacks: 9, pearl: 2791.626 },
  ];
  const losses = [
    { target: "scraptrader", attacks: 19, pearl: 8430.975 },
    { target: "crypt0gnome", attacks: 13, pearl: 8406.738 },
    { target: "deathwing", attacks: 8, pearl: 5436.636 },
  ];

  const records = [
    { kind: "attacked" as const, target: "garlet-68", ago: "2 hours ago", roll: 83.35, pearl: 471.194 },
    { kind: "attacked" as const, target: "supriya.gupta", ago: "2 hours ago", roll: 30.13, pearl: 170.329 },
    { kind: "attacked" as const, target: "khangthecat", ago: "10 hours ago", roll: 70.89, pearl: 468.119 },
    { kind: "attacked" as const, target: "toqs1986-d", ago: "10 hours ago", roll: 71.06, pearl: 470.888 },
    { kind: "attacked" as const, target: "militech", ago: "18 hours ago", roll: 51.67, pearl: 327.696 },
    { kind: "missed" as const, target: "whodafunk10", ago: "2 days ago", roll: 88.62, pearl: 0 },
    { kind: "attacked" as const, target: "ianmcg", ago: "2 days ago", roll: 28.75, pearl: 231.545 },
    { kind: "attacked" as const, target: "silentriot", ago: "3 days ago", roll: 81.66, pearl: 532.691 },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-2">
        <SummaryCard title="Win CROWN" subtitle="(past 200 battles)" total="34,926.567" rate="43.15%" tone="glow" rows={wins.map((w) => ({ name: w.target, sub: `${w.attacks} attacks`, value: `+ ${w.pearl.toLocaleString()} CROWN`, tone: "glow" as const }))} eyebrow="Top Targets" />
        <SummaryCard title="Lost CROWN" subtitle="(past 200 battles)" total="46,012.133" rate="56.85%" tone="coral" rows={losses.map((w) => ({ name: w.target, sub: `${w.attacks} attacks`, value: `- ${w.pearl.toLocaleString()} CROWN`, tone: "coral" as const }))} eyebrow="Top Robbers" />
      </div>

      <RecordTable
        eyebrow="Latest 200 records"
        columns={["Event", "Target", "When", "Roll", "CROWN"]}
        rows={records.map((r, i) => [
          <Status key={i} tone={r.kind === "attacked" ? "glow" : "muted"}>
            {r.kind === "attacked" ? "You attacked" : "You missed your target"}
          </Status>,
          <span key={`t-${i}`} className="text-foreground">{r.target}</span>,
          <span key={`w-${i}`} className="text-muted-foreground">{r.ago}</span>,
          <span key={`ro-${i}`} className="tabular-nums text-foreground">Roll: {r.roll.toFixed(2)}%</span>,
          <span key={`p-${i}`} className={`tabular-nums font-semibold ${r.pearl > 0 ? "text-glow" : "text-muted-foreground"}`}>
            {r.pearl > 0 ? `+${r.pearl.toFixed(3)}` : "+0"} CROWN
          </span>,
        ])}
      />
    </div>
  );
}

// ─── Claim ─────────────────────────────────────────────────────────────────
function ClaimLogs() {
  const days = [
    { date: "Jun 23, 2026", claims: 5, pearl: 10969.429 },
    { date: "Jun 22, 2026", claims: 6, pearl: 12524.324 },
    { date: "Jun 21, 2026", claims: 6, pearl: 12720.940 },
    { date: "Jun 20, 2026", claims: 6, pearl: 13201.980 },
    { date: "Jun 19, 2026", claims: 6, pearl: 13783.899 },
  ];
  const records = [
    { ago: "2 hours ago", when: "Tue, Jun 23, 2026 7:57 PM", pearl: 2428.945 },
    { ago: "6 hours ago", when: "Tue, Jun 23, 2026 3:56 PM", pearl: 1785.371 },
    { ago: "10 hours ago", when: "Tue, Jun 23, 2026 11:55 AM", pearl: 2721.504 },
    { ago: "14 hours ago", when: "Tue, Jun 23, 2026 7:54 AM", pearl: 1800.983 },
    { ago: "18 hours ago", when: "Tue, Jun 23, 2026 3:50 AM", pearl: 2232.625 },
    { ago: "a day ago", when: "Mon, Jun 22, 2026 11:50 PM", pearl: 1782.760 },
    { ago: "a day ago", when: "Mon, Jun 22, 2026 7:49 PM", pearl: 2748.666 },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-[1fr_2fr]">
        <div className="rounded-lg border border-border/60 bg-card/70 p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Claimed CROWN <span className="ml-1 text-muted-foreground/60">(past 100 claims)</span></p>
          <p className="mt-1 font-display text-2xl font-bold text-glow">216,120.024 CROWN</p>
        </div>
        <div className="rounded-lg border border-border/60 bg-card/70 p-4">
          <p className="text-[10px] uppercase tracking-wider text-glow">Last Days</p>
          <ul className="mt-2 divide-y divide-border/30">
            {days.map((d) => (
              <li key={d.date} className="flex items-center justify-between py-1.5">
                <div>
                  <p className="text-xs text-foreground">{d.date}</p>
                  <p className="text-[10px] text-muted-foreground">{d.claims} claims</p>
                </div>
                <span className="font-semibold tabular-nums text-glow">+ {d.pearl.toLocaleString()} CROWN</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <RecordTable
        eyebrow="Latest 100 records"
        columns={["Event", "When (ago)", "Timestamp", "CROWN"]}
        rows={records.map((r, i) => [
          <Status key={i} tone="glow">Claim</Status>,
          <span key={`w-${i}`} className="text-muted-foreground">{r.ago}</span>,
          <span key={`ts-${i}`} className="text-muted-foreground">{r.when}</span>,
          <span key={`p-${i}`} className="tabular-nums font-semibold text-glow">+{r.pearl.toFixed(3)} CROWN</span>,
        ])}
      />
    </div>
  );
}

// ─── Chest ─────────────────────────────────────────────────────────────────
function CrateLogs() {
  const records = [
    { ago: "3 hours ago", chest: "Common Chest", rarity: "Common", item: "Tidefin Greaves #14438", value: "Damage +4.79" },
    { ago: "1 day ago", chest: "Uncommon Chest", rarity: "Uncommon", item: "Water Skuttle #14579", value: "Damage +6.78" },
    { ago: "4 days ago", chest: "Rare Chest", rarity: "Rare", item: "Leviathan Cutter #11464", value: "Speed +12.4" },
    { ago: "1 week ago", chest: "Epic Chest", rarity: "Epic", item: "Pressure Lance #11203", value: "Damage +18.4" },
  ];
  return (
    <RecordTable
      eyebrow="Chest opens"
      columns={["When", "Chest", "Result", "Highlight"]}
      rows={records.map((r, i) => [
        <span key={i} className="text-muted-foreground">{r.ago}</span>,
        <span key={`c-${i}`} className="text-foreground">{r.chest}</span>,
        <span key={`r-${i}`} className="text-foreground">{r.item}</span>,
        <span key={`v-${i}`} className="text-glow">{r.value}</span>,
      ])}
    />
  );
}

// ─── Item ──────────────────────────────────────────────────────────────────
function ItemLogs() {
  const records = [
    { ago: "1 hour ago", kind: "Equip", item: "Tide Fang #3119" },
    { ago: "5 hours ago", kind: "Unequip", item: "Pearl Ward #14605" },
    { ago: "1 day ago", kind: "Mint", item: "Abyssal Drifter #14097" },
    { ago: "3 days ago", kind: "Transfer", item: "Tidefin Greaves #14438" },
  ];
  return (
    <RecordTable
      eyebrow="Item events"
      columns={["When", "Event", "Item"]}
      rows={records.map((r, i) => [
        <span key={i} className="text-muted-foreground">{r.ago}</span>,
        <Status key={`s-${i}`} tone="glow">{r.kind}</Status>,
        <span key={`it-${i}`} className="text-foreground">{r.item}</span>,
      ])}
    />
  );
}

// ─── Forge ─────────────────────────────────────────────────────────────────
function ForgeLogs() {
  const records = [
    { ago: "2 days ago", recipe: "100 Common Shards", result: "1× Common Chest" },
    { ago: "5 days ago", recipe: "100 Uncommon Shards", result: "1× Uncommon Chest" },
    { ago: "2 weeks ago", recipe: "100 Rare Shards", result: "1× Rare Chest" },
  ];
  return (
    <RecordTable
      eyebrow="Forge history"
      columns={["When", "Recipe", "Result"]}
      rows={records.map((r, i) => [
        <span key={i} className="text-muted-foreground">{r.ago}</span>,
        <span key={`re-${i}`} className="text-foreground">{r.recipe}</span>,
        <span key={`res-${i}`} className="text-glow">{r.result}</span>,
      ])}
    />
  );
}

// ─── Salvage ───────────────────────────────────────────────────────────────
function SalvageLogs() {
  const records = [
    { ago: "1 day ago", item: "Tidefin Greaves #14438", shards: "+1 Common Shard" },
    { ago: "1 week ago", item: "Brine Caster #14628", shards: "+1 Common Shard" },
    { ago: "3 weeks ago", item: "Current Skiff #9087", shards: "+1 Uncommon Shard" },
  ];
  return (
    <RecordTable
      eyebrow="Salvage history"
      columns={["When", "Item", "Refund"]}
      rows={records.map((r, i) => [
        <span key={i} className="text-muted-foreground">{r.ago}</span>,
        <span key={`it-${i}`} className="text-foreground">{r.item}</span>,
        <span key={`sh-${i}`} className="text-glow">{r.shards}</span>,
      ])}
    />
  );
}

// ─── Market ────────────────────────────────────────────────────────────────
function MarketLogs() {
  const records = [
    { item: "Uncommon Shards", qty: 1.23, action: "Purchased item", owner: "mabi1104", buyer: "bengbenggg", ago: "a day ago", price: 0.1 },
    { item: "Common Shards", qty: 2.36, action: "Purchased item", owner: "mabi1104", buyer: "bengbenggg", ago: "a day ago", price: 0.1 },
    { item: "Uncommon Shards", qty: 2.63, action: "Purchased item", owner: "aki1104", buyer: "bengbenggg", ago: "a day ago", price: 0.1 },
    { item: "Common Shards", qty: 1.77, action: "Purchased item", owner: "aki1104", buyer: "bengbenggg", ago: "a day ago", price: 0.1 },
    { item: "Uncommon Shards", qty: 1.36, action: "Purchased item", owner: "synchro08", buyer: "bengbenggg", ago: "a day ago", price: 0.1 },
    { item: "Common Shards", qty: 1.62, action: "Listed item", owner: "synchro08", buyer: "—", ago: "a day ago", price: 0.1 },
  ];
  return (
    <RecordTable
      eyebrow="Records 1 – 200"
      columns={["Item", "Qty", "Action", "Owner / Seller", "Buyer / Recipient", "When", "Price"]}
      rows={records.map((r, i) => [
        <span key={i} className="text-foreground">{r.item}</span>,
        <span key={`q-${i}`} className="tabular-nums text-muted-foreground">{r.qty.toFixed(2)}</span>,
        <Status key={`s-${i}`} tone="glow">{r.action}</Status>,
        <span key={`o-${i}`} className="text-foreground">{r.owner}</span>,
        <span key={`b-${i}`} className="text-foreground">{r.buyer}</span>,
        <span key={`ag-${i}`} className="text-muted-foreground">{r.ago}</span>,
        <span key={`p-${i}`} className="tabular-nums font-semibold text-pearl">{r.price.toFixed(3)} HIVE</span>,
      ])}
    />
  );
}

// ─── Boss ──────────────────────────────────────────────────────────────────
function BossLogs() {
  const rows: ReactNode[][] = [
    ["3 hours ago", "Oceana", <span key="b1" className="text-glow">Leviathan</span>, <Status key="s1" tone="glow">Victory</Status>, "+100 XP", <span key="r1" className="text-pearl">Epic Chest</span>],
    ["8 hours ago", "Aetheria", <span key="b2" className="text-glow">Leviathan</span>, <Status key="s2" tone="coral">Defeated</Status>, "+25 XP", "—"],
    ["1 day ago", "Crystallis", <span key="b3" className="text-glow">Shardmaw</span>, <Status key="s3" tone="glow">Victory</Status>, "+100 XP", <span key="r3" className="text-coral">Legendary Potion</span>],
    ["2 days ago", "Aetheron", <span key="b4" className="text-glow">Stormcaller</span>, <Status key="s4" tone="glow">Victory</Status>, "+100 XP", <span key="r4" className="text-pearl">Rare Chest</span>],
    ["3 days ago", "Frostheim", <span key="b5" className="text-glow">Rimewyrm</span>, <Status key="s5" tone="coral">Defeated</Status>, "+25 XP", "—"],
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatPill label="Boss Wins" value="12" tone="glow" />
        <StatPill label="Boss Losses" value="4" tone="coral" />
        <StatPill label="Total Drops" value="9" tone="pearl" />
      </div>
      <RecordTable
        eyebrow="Boss Fight History"
        columns={["When", "Realm", "Boss", "Result", "XP", "Reward"]}
        rows={rows}
      />
    </div>
  );
}

// ─── Quest ─────────────────────────────────────────────────────────────────
function QuestLogs() {
  const rows: ReactNode[][] = [
    ["2 hours ago", <TierBadge key="t1" t="T3" />, "Combat", "Raid: The Iron Fortress", <Status key="s1" tone="glow">Completed</Status>, "4 draws", <span key="r1" className="text-pearl">235 CROWN</span>],
    ["5 hours ago", <TierBadge key="t2" t="T2" />, "Salvage", "Wreck of the CSF Meridian", <Status key="s2" tone="glow">Completed</Status>, "3 draws", <span key="r2" className="text-pearl">100 CROWN</span>],
    ["1 day ago", <TierBadge key="t3" t="T5" />, "Shell Armor", "Hold: The Sundering Gate", <Status key="s3" tone="coral">Failed</Status>, "0 draws", "—"],
    ["1 day ago", <TierBadge key="t4" t="T1" />, "Stealth", "Op: Ghostwalk", <Status key="s4" tone="glow">Completed</Status>, "2 draws", <span key="r4" className="text-pearl">20 CROWN</span>],
    ["2 days ago", <TierBadge key="t5" t="T4" />, "Fortune", "Hunt: Vault of the Wanderer", <Status key="s5" tone="glow">Completed</Status>, "6 draws", <span key="r5" className="text-pearl">985 CROWN</span>],
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatPill label="Quests Completed" value="48" tone="glow" />
        <StatPill label="Shards Earned" value="127" tone="pearl" />
        <StatPill label="CROWN Earned" value="14,820" tone="coral" />
      </div>
      <RecordTable
        eyebrow="Quest Collection History"
        columns={["When", "Tier", "Type", "Mission", "Result", "Draws", "Reward"]}
        rows={rows}
      />
    </div>
  );
}

function TierBadge({ t }: { t: "T1" | "T2" | "T3" | "T4" | "T5" }) {
  const tones: Record<string, string> = {
    T1: "border-slate-500/50 bg-slate-800/60 text-slate-200",
    T2: "border-emerald-500/50 bg-emerald-900/40 text-emerald-300",
    T3: "border-sky-500/50 bg-sky-900/40 text-sky-300",
    T4: "border-amber-500/50 bg-amber-900/40 text-amber-300",
    T5: "border-rose-500/50 bg-rose-900/40 text-rose-300",
  };
  return <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${tones[t]}`}>{t}</span>;
}

// ─── shared helpers ────────────────────────────────────────────────────────
function SummaryCard({
  title,
  subtitle,
  total,
  rate,
  tone,
  rows,
  eyebrow,
}: {
  title: string;
  subtitle: string;
  total: string;
  rate: string;
  tone: "glow" | "coral";
  eyebrow: string;
  rows: { name: string; sub: string; value: string; tone: "glow" | "coral" }[];
}) {
  const toneText = tone === "glow" ? "text-glow" : "text-coral";
  return (
    <div className="rounded-lg border border-border/60 bg-card/70 p-4">
      <header className="flex items-center justify-between gap-2 border-b border-border/40 pb-2">
        <div>
          <p className="text-xs font-semibold text-foreground">{title}</p>
          <p className="text-[10px] text-muted-foreground">{subtitle}</p>
        </div>
        <p className={`font-display text-2xl font-bold tabular-nums ${toneText}`}>{total} CROWN</p>
        <span className={`font-display text-xl font-bold ${toneText}`}>{rate}</span>
      </header>
      <p className="mt-2 text-[10px] uppercase tracking-wider text-glow">{eyebrow}</p>
      <ul className="mt-2 divide-y divide-border/30">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center justify-between py-1.5">
            <div>
              <p className="text-xs text-foreground">{r.name}</p>
              <p className="text-[10px] text-muted-foreground">{r.sub}</p>
            </div>
            <span className={`font-semibold tabular-nums ${r.tone === "glow" ? "text-glow" : "text-coral"}`}>{r.value}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 text-center">
        <GhostButton>Show More</GhostButton>
      </div>
    </div>
  );
}

function RecordTable({
  eyebrow,
  columns,
  rows,
}: {
  eyebrow: string;
  columns: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/70">
      <header className="flex items-center justify-between border-b border-border/40 px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-glow">{eyebrow}</p>
        <div className="flex items-center gap-2">
          <GhostButton>Previous</GhostButton>
          <GhostButton>Next</GhostButton>
        </div>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-xs">
          <thead>
            <tr className="border-b border-border/40 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
              {columns.map((c) => (
                <th key={c} className="px-3 py-2 font-semibold">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-border/30 last:border-0 hover:bg-abyss-deep/40">
                {r.map((cell, j) => (
                  <td key={j} className="px-3 py-2.5">{cell}</td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={columns.length} className="px-3 py-12 text-center text-sm text-muted-foreground">No records.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Status({ children, tone }: { children: ReactNode; tone: "glow" | "coral" | "muted" }) {
  const dot = tone === "glow" ? "bg-glow" : tone === "coral" ? "bg-coral" : "bg-muted-foreground";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span className="text-foreground">{children}</span>
    </span>
  );
}
