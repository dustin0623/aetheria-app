/**
 * Daily Missions — full-page hero layout inspired by Aetheria's quest board.
 *
 * Top: page header (handled by GameShell top bar).
 * Body: full-bleed stormy hero with centered "DAILY MISSIONS" title,
 *       reset countdown + oracle multiplier, and a horizontal scrolling
 *       carousel of mission cards. An "Info" button opens the full
 *       Daily Quest System explainer modal.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { GameShell, fmt } from "@/components/game/GameShell";
import { toast } from "sonner";
import { useDiverActions } from "@/lib/game/store";
import heroBg from "@/assets/quests-hero.jpg";

type Tier = "T1" | "T2" | "T3" | "T4" | "T5";
type QuestType = "STEALTH" | "SALVAGE" | "COMBAT" | "DEFENSE" | "FORTUNE";
type ReqState = "ok" | "fail";

interface MissionReq {
  label: string;
  state: ReqState;
}

interface Mission {
  id: string;
  tier: Tier;
  type: QuestType;
  title: string;
  duration: string;
  reward: number;
  reqs: MissionReq[];
  status: "locked" | "completed" | "available" | "active";
  art: string; // gradient seed
}

const MISSIONS: Mission[] = [
  {
    id: "m1",
    tier: "T1",
    type: "STEALTH",
    title: "Drift: The Silent Shoals",
    duration: "1h",
    reward: 55,
    reqs: [
      { label: "Lv", state: "ok" },
      { label: "DODGE", state: "fail" },
    ],
    status: "locked",
    art: "from-slate-700 via-slate-900 to-emerald-950",
  },
  {
    id: "m2",
    tier: "T2",
    type: "SALVAGE",
    title: "Salvage: Wreck of the Meridian",
    duration: "4h",
    reward: 240,
    reqs: [],
    status: "completed",
    art: "from-amber-900 via-stone-900 to-zinc-950",
  },
  {
    id: "m3",
    tier: "T3",
    type: "COMBAT",
    title: "Raid: The Coral Bastion",
    duration: "12h",
    reward: 980,
    reqs: [],
    status: "completed",
    art: "from-emerald-900 via-teal-950 to-slate-950",
  },
  {
    id: "m4",
    tier: "T5",
    type: "DEFENSE",
    title: "Hold: The Sunken Gate",
    duration: "2d",
    reward: 10800,
    reqs: [
      { label: "Lv", state: "fail" },
      { label: "SHELL", state: "ok" },
      { label: "Mount", state: "ok" },
    ],
    status: "locked",
    art: "from-fuchsia-700 via-violet-900 to-indigo-950",
  },
  {
    id: "m5",
    tier: "T2",
    type: "FORTUNE",
    title: "Hunt: Lost Cargo — Drift Convoy",
    duration: "4h",
    reward: 271,
    reqs: [
      { label: "Lv", state: "ok" },
      { label: "LUCK", state: "fail" },
    ],
    status: "locked",
    art: "from-teal-700 via-cyan-900 to-slate-950",
  },
  {
    id: "m6",
    tier: "T5",
    type: "DEFENSE",
    title: "Hold: The Abyssal Resonance Array",
    duration: "2d",
    reward: 10800,
    reqs: [{ label: "Lv", state: "fail" }],
    status: "locked",
    art: "from-rose-800 via-fuchsia-900 to-slate-950",
  },
];

const TYPE_ICON: Record<QuestType, string> = {
  STEALTH: "◐",
  SALVAGE: "⚙",
  COMBAT: "⚔",
  DEFENSE: "🛡",
  FORTUNE: "✦",
};

const TIER_TONE: Record<Tier, string> = {
  T1: "bg-slate-800/80 text-slate-200 border-slate-500/50",
  T2: "bg-emerald-900/70 text-emerald-300 border-emerald-500/50",
  T3: "bg-sky-900/70 text-sky-300 border-sky-500/50",
  T4: "bg-amber-900/70 text-amber-300 border-amber-500/50",
  T5: "bg-rose-900/70 text-rose-300 border-rose-500/50",
};

function useCountdown(targetMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const diff = Math.max(0, targetMs - now);
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  return `${h}h ${m}m ${s}s`;
}

function MissionCard({ m, onAction }: { m: Mission; onAction: (m: Mission) => void }) {
  const statusTone =
    m.status === "completed"
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
      : m.status === "locked"
        ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
        : "border-glow/40 bg-glow/10 text-glow";
  const statusLabel =
    m.status === "completed"
      ? "✓ Completed"
      : m.status === "locked"
        ? "🔒 Locked"
        : m.status === "active"
          ? "⏱ In progress"
          : "▶ Start";

  return (
    <article className="group relative flex h-[260px] w-[220px] shrink-0 flex-col overflow-hidden rounded-md border border-border/50 bg-card/40 shadow-[0_10px_40px_-20px_rgba(0,0,0,0.8)] transition hover:-translate-y-1 hover:border-glow/40">
      {/* Art */}
      <div
        className={`relative h-[120px] w-full bg-gradient-to-br ${m.art}`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent,rgba(0,0,0,0.6))]" />
        <span
          className={`absolute left-2 top-2 rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${TIER_TONE[m.tier]}`}
        >
          {m.tier}
        </span>
        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded bg-black/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-pearl backdrop-blur">
          <span aria-hidden>{TYPE_ICON[m.type]}</span>
          {m.type}
        </span>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2 p-2.5">
        <p className="line-clamp-2 text-[13px] font-semibold leading-tight text-foreground">
          {m.title}
        </p>

        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden>⏱</span>
            {m.duration}
          </span>
          <span className="font-semibold tabular-nums text-pearl">
            {fmt(m.reward)} CROWN
          </span>
        </div>

        {m.reqs.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {m.reqs.map((r) => (
              <span
                key={r.label}
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  r.state === "ok"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                {r.label} {r.state === "ok" ? "✓" : "✗"}
              </span>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => onAction(m)}
          disabled={m.status === "locked"}
          className={`mt-auto rounded border px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${statusTone}`}
        >
          {statusLabel}
        </button>
      </div>
    </article>
  );
}

function QuestsPage() {
  const [infoOpen, setInfoOpen] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const actions = useDiverActions();

  const handleMission = (m: Mission) => {
    if (m.status === "locked") {
      toast.error("Requirements not met for this mission.");
      return;
    }
    const r = actions.collectQuest(m.reward, m.title);
    if (r.ok) toast.success(r.message);
    else toast.error(r.message);
  };

  // Next UTC midnight
  const resetTarget = useMemo(() => {
    const d = new Date();
    d.setUTCHours(24, 0, 0, 0);
    return d.getTime();
  }, []);
  const countdown = useCountdown(resetTarget);

  const scrollBy = (dir: 1 | -1) => {
    scrollerRef.current?.scrollBy({ left: dir * 260, behavior: "smooth" });
  };

  return (
    <GameShell hideSidebar>
      <div
        className="relative -mx-3 -mb-6 -mt-3 min-h-[calc(100vh-3.75rem)] overflow-hidden sm:-mx-4 lg:-mx-6"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(5,10,18,0.55), rgba(5,10,18,0.92)), url(${heroBg})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {/* Top utility row */}
        <div className="flex items-center justify-end px-4 pt-4 lg:px-8">
          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-black/40 px-3 py-1.5 text-xs font-semibold text-foreground backdrop-blur transition hover:border-glow/50 hover:text-glow"
          >
            Info <span className="inline-grid h-4 w-4 place-items-center rounded-full border border-current text-[10px]">i</span>
          </button>
        </div>

        {/* Hero title block */}
        <div className="flex flex-col items-center justify-center px-4 pb-6 pt-24 text-center lg:pt-32">
          <h1 className="font-display text-3xl font-bold uppercase tracking-[0.32em] text-foreground drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] sm:text-4xl">
            Daily Missions
          </h1>
          <p className="mt-2 text-sm font-semibold text-glow">
            Resets in <span className="tabular-nums">{countdown}</span>
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <span aria-hidden>📈</span>
            <span className="font-semibold text-pearl">2.70×</span>
            <span>·</span>
            <span>$0.00000979</span>
          </p>
        </div>

        {/* Mission carousel */}
        <div className="relative pb-16">
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label="Scroll left"
            className="absolute left-2 top-1/2 z-10 hidden -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full border border-border/60 bg-black/50 text-foreground backdrop-blur transition hover:border-glow/60 hover:text-glow lg:grid"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label="Scroll right"
            className="absolute right-2 top-1/2 z-10 hidden -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full border border-border/60 bg-black/50 text-foreground backdrop-blur transition hover:border-glow/60 hover:text-glow lg:grid"
          >
            ›
          </button>

          <div
            ref={scrollerRef}
            className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 lg:px-16 [scrollbar-width:thin]"
          >
            {MISSIONS.map((m) => (
              <div key={m.id} className="snap-start">
                <MissionCard m={m} onAction={handleMission} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto border-border/60 bg-card/95 backdrop-blur">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-glow">
              Daily Quest System
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 text-sm text-muted-foreground">
            <p>
              A new board of 5–6 missions is drawn daily at midnight UTC — the
              same board for all players. Complete missions to earn shards
              (which forge into chests) and XP.
            </p>

            <section>
              <h3 className="mb-2 text-base font-bold text-glow">Tiers</h3>
              <div className="overflow-x-auto rounded border border-border/60">
                <table className="w-full text-left text-xs">
                  <thead className="bg-abyss-deep/60 text-[10px] uppercase tracking-wider text-foreground">
                    <tr>
                      <th className="px-2 py-2">Tier</th>
                      <th className="px-2 py-2">Level</th>
                      <th className="px-2 py-2">Str/Shell/Eng</th>
                      <th className="px-2 py-2">Luck/Dodge</th>
                      <th className="px-2 py-2">Cost</th>
                      <th className="px-2 py-2">Duration</th>
                      <th className="px-2 py-2">Draws</th>
                      <th className="px-2 py-2">Item</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {(
                      [
                        ["T1", "1+", "10+", "2+", "20×2.70", "1h", "2", "Optional"],
                        ["T2", "10+", "50+", "5+", "100×2.70", "4h", "3", "Optional"],
                        ["T3", "25+", "100+", "12+", "235×2.70", "12h", "4", "Required"],
                        ["T4", "50+", "200+", "20+", "985×2.70", "1d", "6", "Required"],
                        ["T5", "100+", "500+", "40+", "4010×2.70", "2d", "10", "Required"],
                      ] as const
                    ).map((row) => (
                      <tr key={row[0]} className="text-foreground/90">
                        <td className="px-2 py-1.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${TIER_TONE[row[0] as Tier]}`}
                          >
                            {row[0]}
                          </span>
                        </td>
                        {row.slice(1).map((c, i) => (
                          <td key={i} className="px-2 py-1.5 tabular-nums">
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs">
                Luck and Dodge can only be raised through NFT items — they sum
                across all 5 equipped slots. Strength, Shell, and Engineering
                are upgradeable with CROWN and use the higher threshold.
              </p>
            </section>

            <section>
              <h3 className="mb-2 text-base font-bold text-glow">Roll & Loot</h3>
              <p>
                On collect, a seeded roll (0–100) is scaled by your primary
                stat relative to the tier requirement — the further above the
                requirement, the bigger the bonus (up to +75%). The result
                maps to a draw count (0.5× to 3× base draws). Each draw
                independently picks a shard rarity from the quest type's
                weighted table.
              </p>
              <p className="mt-2">
                Higher tiers give fewer shards per draw but much better rarity
                — T5 has a 15.7% legendary chance per draw, while T1–T2 drop
                almost entirely Common/Uncommon.
              </p>
            </section>

            <section>
              <h3 className="mb-2 text-base font-bold text-glow">
                Oracle Pricing
              </h3>
              <p>
                Base costs are multiplied by a dual oracle that tracks both
                CROWN and MANA prices. The MANA factor is one-way — it only
                ever raises costs, never lowers them. Updates every 4h with a
                50% circuit breaker. At current prices:{" "}
                <span className="font-bold text-pearl">2.70×</span>.
              </p>
            </section>

            <section>
              <h3 className="mb-2 text-base font-bold text-glow">Item Bonus</h3>
              <p>
                Equipped items give two independent draw bonuses on top of
                your base draws. Rarity bonus: Rare, Epic, and Legendary items
                grant +1 guaranteed extra draw every collect. Level bonus:
                every forge level above 1 adds +5% chance of one more draw.
              </p>
            </section>

            <section>
              <h3 className="mb-2 text-base font-bold text-glow">
                Luck & Dodge
              </h3>
              <p>
                Luck and Dodge are item-only stats — they cannot be upgraded
                with CROWN and must come from NFT items across all 5 equipped
                slots. Stealth quests use Dodge as the primary stat; Fortune
                quests use Luck.
              </p>
            </section>
          </div>
        </DialogContent>
      </Dialog>
    </GameShell>
  );
}

export const Route = createFileRoute("/game/quests")({
  head: () => ({
    meta: [
      { title: "Daily Missions — Aetheria" },
      {
        name: "description",
        content:
          "Daily mission board: stealth, salvage, combat, defense, and fortune runs that rotate every UTC midnight.",
      },
    ],
  }),
  component: QuestsPage,
});
