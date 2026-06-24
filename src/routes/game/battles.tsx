/**
 * Battles — raid command deck.
 *
 * Combat-focused page with: combat stat header, target filters/sort,
 * difficulty-rated target cards, estimated steal preview, and a live
 * recent battles feed pulled from the game log.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Swords,
  Shield,
  Sparkles,
  Zap,
  Search,
  Flame,
  ChevronRight,
  Crosshair,
  Eye,
  Skull,
  Trophy,
} from "lucide-react";

import { GameShell } from "@/components/game/GameShell";
import { useDiver, useDiverActions, useGameLog } from "@/lib/game/store";
import { RAID_TARGETS } from "@/lib/game/catalog";
import type { ActionResult } from "@/lib/game/store";
import heroBg from "@/assets/aetheria-hero.jpg";

const dec = (n: number, d = 3) =>
  n.toLocaleString("en-US", { maximumFractionDigits: d });
const int = (n: number) => Math.floor(n).toLocaleString("en-US");

function countdown(ms: number): string {
  if (ms <= 0) return "ready";
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

function notify(r: ActionResult) {
  if (r.ok) toast.success(r.message);
  else toast.error(r.message);
}

type SortKey = "vault" | "difficulty" | "dodge" | "name";
type Filter = "all" | "beatable" | "rich";

interface Rated {
  target: (typeof RAID_TARGETS)[number];
  difficulty: "easy" | "fair" | "hard" | "blocked";
  diffScore: number;
  estSteal: number;
}

function rateTarget(
  t: (typeof RAID_TARGETS)[number],
  myStrength: number,
  myFocus: number,
): Rated {
  const canHit = myStrength > t.defense || myFocus > 0;
  const margin = (myStrength - t.defense) / Math.max(1, t.defense);
  let difficulty: Rated["difficulty"];
  if (!canHit) difficulty = "blocked";
  else if (margin >= 0.25) difficulty = "easy";
  else if (margin >= 0) difficulty = "fair";
  else difficulty = "hard";
  // estimated steal: avg roll % accounting for dodge
  const avgRoll = 50; // midpoint of 0..100
  const dodgePenalty = Math.max(0, 1 - t.dodge / 100);
  const estSteal = (t.vault * (avgRoll / 100)) * dodgePenalty;
  return { target: t, difficulty, diffScore: margin, estSteal };
}

const DIFF_STYLES: Record<Rated["difficulty"], { ring: string; chip: string; label: string; icon: typeof Crosshair }> = {
  easy:    { ring: "ring-emerald-500/40 hover:ring-emerald-400/70", chip: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30", label: "Easy",    icon: Crosshair },
  fair:    { ring: "ring-amber-500/40 hover:ring-amber-400/70",     chip: "bg-amber-500/15 text-amber-300 border-amber-500/30",       label: "Fair",    icon: Eye },
  hard:    { ring: "ring-rose-500/40 hover:ring-rose-400/70",       chip: "bg-rose-500/15 text-rose-300 border-rose-500/30",          label: "Hard",    icon: Flame },
  blocked: { ring: "ring-zinc-700/50",                              chip: "bg-zinc-700/30 text-zinc-400 border-zinc-600/40",          label: "Blocked", icon: Skull },
};

function BattlesPage() {
  const view = useDiver();
  const actions = useDiverActions();
  const { log } = useGameLog();

  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("vault");
  const [filter, setFilter] = useState<Filter>("all");

  const myStrength = view.raw.stats.damage;
  const myFocus = view.raw.consumables.focus;

  const rated = useMemo<Rated[]>(() => {
    const list = RAID_TARGETS.map((t) => rateTarget(t, myStrength, myFocus));
    const filtered = list.filter((r) => {
      if (query && !r.target.name.toLowerCase().includes(query.toLowerCase())) return false;
      if (filter === "beatable") return r.difficulty !== "blocked";
      if (filter === "rich") return r.target.vault >= 600;
      return true;
    });
    filtered.sort((a, b) => {
      if (sortBy === "vault") return b.target.vault - a.target.vault;
      if (sortBy === "dodge") return a.target.dodge - b.target.dodge;
      if (sortBy === "name") return a.target.name.localeCompare(b.target.name);
      return b.diffScore - a.diffScore;
    });
    return filtered;
  }, [myStrength, myFocus, query, sortBy, filter]);

  const recentBattles = useMemo(
    () => log.filter((e) => e.kind === "battle").slice(0, 8),
    [log],
  );

  const totals = useMemo(() => {
    const battles = log.filter((e) => e.kind === "battle");
    const wins = battles.filter((b) => (b.amount ?? 0) > 0);
    const stolen = wins.reduce((sum, b) => sum + (b.amount ?? 0), 0);
    return { fought: battles.length, wins: wins.length, stolen };
  }, [log]);

  const attackBest = () => {
    const best = rated.find((r) => r.difficulty !== "blocked");
    if (!best) return toast.error("No beatable targets in the list.");
    notify(actions.raid(best.target));
  };

  return (
    <GameShell hideSidebar>
      <div
        className="relative -mx-3 sm:-mx-4 lg:-mx-6"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(5,10,18,0.94), rgba(5,10,18,0.97)), url(${heroBg})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundAttachment: "fixed",
        }}
      >
        <div className="mx-auto max-w-[88rem] space-y-5 px-3 py-6 sm:px-4 lg:px-6">
          {/* ===== Command Header ===== */}
          <section className="overflow-hidden rounded-xl border border-coral/30 bg-gradient-to-br from-coral/10 via-card/70 to-abyss-deep/80 p-5 backdrop-blur">
            <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
              <div className="min-w-0 space-y-3">
                <div className="flex items-center gap-2">
                  <Swords className="h-5 w-5 text-coral" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-coral">War Room</span>
                </div>
                <h1 className="font-display text-3xl font-black leading-tight text-foreground sm:text-4xl">
                  Pick a target. Take their pearls.
                </h1>
                <p className="text-sm text-muted-foreground">
                  Each raid spends 1 attack charge. Your <span className="text-foreground">Strength</span> must exceed their <span className="text-foreground">Shell</span> — or burn a Focus to bypass.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[28rem]">
                <StatTile icon={Zap} label="Attacks" value={`${view.attackCharges.current}/${view.attackCharges.max}`} sub={`Next: ${countdown(view.attackCharges.nextInMs)}`} accent="text-glow" />
                <StatTile icon={Swords} label="Strength" value={int(myStrength)} sub="Your damage" accent="text-coral" />
                <StatTile icon={Shield} label="Shell" value={int(view.raw.stats.defense)} sub="Your defense" accent="text-blue-300" />
                <StatTile icon={Sparkles} label="Focus" value={int(myFocus)} sub="Bypass shells" accent="text-amber-300" />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={attackBest}
                disabled={view.attackCharges.current <= 0}
                className="inline-flex items-center gap-2 rounded-md bg-gradient-to-r from-coral to-coral/70 px-4 py-2 text-xs font-bold uppercase tracking-wider text-abyss-deep shadow-[0_0_20px_rgba(255,107,107,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Flame className="h-4 w-4" /> Strike Best Target
              </button>
              <Link to="/game/logs" className="inline-flex items-center gap-1 rounded-md border border-border/60 px-3 py-2 text-xs font-semibold text-foreground transition hover:border-glow/60 hover:text-glow">
                Battle Logs <ChevronRight className="h-3 w-3" />
              </Link>
              <Link to="/game" className="inline-flex items-center gap-1 rounded-md border border-border/60 px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:text-foreground">
                Back to Board
              </Link>

              <div className="ml-auto flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Trophy className="h-3.5 w-3.5 text-amber-300" /> {totals.wins}W / {totals.fought}</span>
                <span className="hidden sm:inline">·</span>
                <span>Lifetime steal: <span className="font-semibold text-pearl">{int(totals.stolen)}</span> CROWN</span>
              </div>
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
            {/* ===== Targets ===== */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-card/60 p-2.5 backdrop-blur">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search target…"
                    className="h-8 w-full rounded-md border border-border/40 bg-abyss-deep/60 pl-8 pr-2 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-glow/60 focus:outline-none"
                  />
                </div>
                <SegButtons<Filter>
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: "all", label: "All" },
                    { value: "beatable", label: "Beatable" },
                    { value: "rich", label: "Rich" },
                  ]}
                />
                <SegButtons<SortKey>
                  value={sortBy}
                  onChange={setSortBy}
                  options={[
                    { value: "vault", label: "Vault" },
                    { value: "difficulty", label: "Easiest" },
                    { value: "dodge", label: "Lowest Dodge" },
                    { value: "name", label: "Name" },
                  ]}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {rated.map((r) => (
                  <TargetCard
                    key={r.target.name}
                    rated={r}
                    disabled={view.attackCharges.current <= 0 || r.difficulty === "blocked"}
                    onAttack={() => notify(actions.raid(r.target))}
                  />
                ))}
                {rated.length === 0 && (
                  <div className="col-span-full rounded-lg border border-dashed border-border/40 p-8 text-center text-sm text-muted-foreground">
                    No targets match your filters.
                  </div>
                )}
              </div>
            </section>

            {/* ===== Recent Battles ===== */}
            <aside className="space-y-3">
              <div className="rounded-lg border border-border/60 bg-card/60 p-4 backdrop-blur">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Flame className="h-3.5 w-3.5 text-coral" /> Recent Raids
                </h3>
                <ul className="mt-3 space-y-2">
                  {recentBattles.length === 0 && (
                    <li className="rounded-md border border-dashed border-border/30 px-3 py-4 text-center text-[11px] text-muted-foreground">
                      No raids yet. Pick a target and strike.
                    </li>
                  )}
                  {recentBattles.map((b) => {
                    const won = (b.amount ?? 0) > 0;
                    const dodged = b.detail === "dodged";
                    return (
                      <li key={b.id} className="rounded-md border border-border/40 bg-abyss-deep/40 p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 text-[12px] leading-snug text-foreground">{b.text}</p>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                              won
                                ? "bg-emerald-500/15 text-emerald-300"
                                : dodged
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-zinc-700/30 text-zinc-400"
                            }`}
                          >
                            {won ? "Win" : dodged ? "Dodge" : "—"}
                          </span>
                        </div>
                        {b.detail && b.detail !== "dodged" && (
                          <p className="mt-1 text-[10px] text-muted-foreground">{b.detail}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="rounded-lg border border-border/60 bg-card/60 p-4 backdrop-blur">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Raid Rules</h3>
                <ul className="mt-2 space-y-1.5 text-[11px] text-muted-foreground">
                  <li>· Strength &gt; Shell, or burn a Focus.</li>
                  <li>· Targets dodge based on % chance.</li>
                  <li>· Steal is capped by your vault size.</li>
                  <li>· New users have 24h protection.</li>
                  <li>· One raid per target per minute.</li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </GameShell>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: typeof Zap;
  label: string;
  value: string;
  sub: string;
  accent: string;
}) {
  return (
    <div className="rounded-md border border-border/50 bg-abyss-deep/60 p-2.5">
      <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
        <Icon className={`h-3 w-3 ${accent}`} />
        {label}
      </div>
      <div className={`mt-1 font-display text-lg font-black tabular-nums ${accent}`}>{value}</div>
      <div className="text-[9px] text-muted-foreground">{sub}</div>
    </div>
  );
}

function SegButtons<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex overflow-hidden rounded-md border border-border/40 bg-abyss-deep/40">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider transition ${
            value === o.value
              ? "bg-glow/15 text-glow"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function TargetCard({
  rated,
  disabled,
  onAttack,
}: {
  rated: Rated;
  disabled: boolean;
  onAttack: () => void;
}) {
  const { target: t, difficulty, estSteal } = rated;
  const style = DIFF_STYLES[difficulty];
  const DiffIcon = style.icon;

  return (
    <article
      className={`group relative flex flex-col gap-3 rounded-xl border border-border/40 bg-card/70 p-4 ring-1 backdrop-blur transition ${style.ring}`}
    >
      <header className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-coral/40 via-glow/30 to-abyss-deep text-sm font-black text-foreground">
          {t.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-sm font-bold text-foreground">{t.name}</h3>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-bold uppercase tracking-wider ${style.chip}`}>
              <DiffIcon className="h-2.5 w-2.5" /> {style.label}
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Vault</div>
          <div className="font-display text-base font-black tabular-nums text-pearl">{dec(t.vault, 0)}</div>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2 text-[10px]">
        <Stat label="STR" value={dec(t.damage, 0)} accent="text-coral" />
        <Stat label="Shell" value={dec(t.defense, 0)} accent="text-blue-300" />
        <Stat label="Dodge" value={`${dec(t.dodge, 1)}%`} accent="text-amber-300" />
      </div>

      <div className="rounded-md border border-border/30 bg-abyss-deep/60 p-2">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-bold uppercase tracking-wider text-muted-foreground">Avg steal</span>
          <span className="font-display text-sm font-black tabular-nums text-glow">
            ~{int(estSteal)} <span className="text-[9px] text-muted-foreground">CROWN</span>
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onAttack}
        disabled={disabled}
        className="inline-flex items-center justify-center gap-1.5 rounded-md border border-coral/50 bg-coral/15 px-3 py-2 text-xs font-bold uppercase tracking-wider text-coral transition hover:bg-coral/25 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Swords className="h-3.5 w-3.5" />
        {difficulty === "blocked" ? "Outgunned" : "Raid"}
      </button>
    </article>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="rounded border border-border/30 bg-abyss-deep/40 px-2 py-1.5">
      <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`font-display text-sm font-bold tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}

export const Route = createFileRoute("/game/battles")({
  head: () => ({
    meta: [
      { title: "Battles — Aetheria" },
      {
        name: "description",
        content: "Raid other divers and steal pearls from their vault.",
      },
    ],
  }),
  component: BattlesPage,
});
