/**
 * Game dashboard — Aetheria command board, wired to the live data layer.
 *
 * Layout (two columns split by a divider):
 *   LEFT  — player identity (name + XP bar), avatar with equipment slots,
 *           and the vault / mining / claim panel.
 *   RIGHT — the upgradeable stat cards: Vault Size, Blessing, Husbandry,
 *           Strength, Shell.
 *   BELOW — the full-width Battles table.
 *
 * All player numbers come from `useDiver()` (real Aetheria formulas) and every
 * button mutates the diver through `useDiverActions()`.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { toast } from "sonner";
import {
  Send,
  ChevronsUp,
  Award,
  Lightbulb,
  Crosshair,
  Shield,
  Zap,
  Wrench,
  Store,
  Info,
  ScrollText,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { GameShell, fmt } from "@/components/game/GameShell";
import { ShopDialog } from "@/components/game/ShopDialog";
import { useDiver, useDiverActions } from "@/lib/game/store";
import featureReef from "@/assets/aetheria-feature-delve.jpg";
import featureHunt from "@/assets/aetheria-feature-heralds.jpg";
import featureChest from "@/assets/aetheria-feature-reliquary.jpg";

import {
  buildStatTable,
  statToPercent,
  STAT_TABLE_LABEL,
  type StatTableKind,
} from "@/lib/game/stat-tables";
import { SLOT_DISPLAY, SLOT_SHORT, BONUS_DISPLAY } from "@/lib/game/labels";
import type { ActionResult } from "@/lib/game/store";
import type { SlotKey } from "@/lib/game/types";
import heroBg from "@/assets/aetheria-hero.jpg";

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------
const dec = (n: number, d = 3) =>
  n.toLocaleString("en-US", { maximumFractionDigits: d });

function countdown(ms: number): string {
  if (ms <= 0) return "ready";
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m ${sec}s`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

function notify(r: ActionResult) {
  if (r.ok) toast.success(r.message);
  else toast.error(r.message);
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
function DashboardPage() {
  return (
    <GameShell hideSidebar>
      <div
        className="relative -mx-3 sm:-mx-4 lg:-mx-6"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(5,10,18,0.92), rgba(5,10,18,0.96)), url(${heroBg})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundAttachment: "fixed",
        }}
      >
        <div className="mx-auto max-w-[80rem] space-y-4 px-3 pb-6 pt-2 sm:px-4 lg:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-6 lg:items-start">
            {/* LEFT — 4 cols */}
            <div className="flex flex-col gap-4 lg:col-span-4">
              <PlayerIdentity />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
                <div className="lg:col-span-1">
                  <AvatarTile />
                </div>
                <div className="lg:col-span-3">
                  <EquipmentList />
                </div>
              </div>
              <EquipmentActions />
              <VaultPanel />
            </div>
            {/* RIGHT — 2 cols */}
            <div className="space-y-3 lg:col-span-2">
              <RightStats />
            </div>
          </div>

          <NavCards />
        </div>

      </div>

    </GameShell>
  );
}

// ---------------------------------------------------------------------------
// Nav cards — Quests / Realms
// ---------------------------------------------------------------------------
function NavCards() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <NavCard
        to="/game/abyss"
        eyebrow="Delve"
        title="Realms"
        description="Cross the five realms and break the dungeons beneath them."
        gradient="linear-gradient(135deg, rgba(72,52,18,0.82), rgba(28,18,8,0.92))"
        image={featureReef}
      />
      <NavCard
        to="/game/quests"
        eyebrow="Decrees"
        title="Guild Hall"
        description="Claim royal decrees and chase your glory."
        gradient="linear-gradient(135deg, rgba(68,40,18,0.82), rgba(28,12,4,0.92))"
        image={featureChest}
      />
      <div className="sm:col-span-2">
        <NavCard
          to="/game/battles"
          eyebrow="War"
          title="War Room"
          description="Raise a war-party against rival lords and plunder their coffers."
          gradient="linear-gradient(135deg, rgba(98,28,28,0.82), rgba(28,8,8,0.92))"
          image={featureHunt}
        />
      </div>

    </div>
  );
}

function NavCard({
  to,
  eyebrow,
  title,
  description,
  gradient,
  image,
}: {
  to: "/game/abyss" | "/game/quests" | "/game/battles";
  eyebrow: string;
  title: string;
  description: string;
  gradient: string;
  image: string;
}) {
  return (
    <Link
      to={to}
      className="group relative block h-full overflow-hidden rounded-lg border border-border/60 p-5 transition hover:border-glow/60 hover:shadow-[0_0_30px_-12px_var(--glow)]"
    >
      <div
        className="absolute inset-0 bg-cover bg-center transition duration-700 group-hover:scale-105"
        style={{ backgroundImage: `url(${image})` }}
      />
      <div
        className="absolute inset-0"
        style={{ backgroundImage: gradient }}
      />
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            {eyebrow}
          </div>
          <h3 className="mt-1 font-display text-2xl font-bold text-foreground">
            {title}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        <span className="text-2xl text-glow transition group-hover:translate-x-1">→</span>
      </div>
    </Link>
  );
}



// ---------------------------------------------------------------------------
// Left column — identity (name + XP bar)
// ---------------------------------------------------------------------------
function PlayerIdentity() {
  const { raw, snapshot } = useDiver();
  const levelPct = Math.min(
    100,
    Math.round((snapshot.xp.current / snapshot.xp.max) * 100),
  );
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-4xl font-bold leading-none text-foreground">
            {raw.username}
          </h1>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-glow">
            ★ {raw.level}
          </span>
        </div>
        <Link
          to="/game/logs"
          aria-label="Logs"
          title="Logs"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-glow/40 bg-glow/10 text-glow transition hover:bg-glow/20"
        >
          <ScrollText className="h-4 w-4" />
        </Link>
      </div>
      <div className="mt-2">
        <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>EXP</span>
          <span className="tabular-nums">
            {fmt(snapshot.xp.current)} / {fmt(snapshot.xp.max)}
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-abyss-deep/80">
          <div className="h-full bg-glow" style={{ width: `${levelPct}%` }} />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Left column — avatar + equipment slots
// ---------------------------------------------------------------------------
const BONUS_TONE: Record<string, string> = {
  Current: "text-glow",
  Strength: "text-coral",
  Shell: "text-pearl",
  Fortune: "text-glow",
};

const bonusLabel = (k: string) =>
  (BONUS_DISPLAY as Record<string, string>)[k] ?? k;

const GEAR_SLOTS: SlotKey[] = ["Trident", "Coral Armor", "Mount", "Totem"];

function AvatarTile() {
  const { raw } = useDiver();
  const avatar = raw.items.Avatar;

  return (
    <div className="relative flex h-full min-h-[14rem] flex-col justify-between overflow-hidden rounded-md border border-border/60 bg-gradient-to-br from-glow/20 to-coral/20 p-3">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/80">
        Avatar
      </span>
      <div className="grid flex-1 place-items-center">
        <span className="font-display text-4xl font-bold text-foreground/90">
          {(avatar?.name ?? raw.username).charAt(0).toUpperCase()}
        </span>
      </div>
      {avatar ? (
        <div className="space-y-0.5">
          <p className="truncate text-[11px] font-semibold text-foreground">
            {avatar.name}
          </p>
          <p className="text-[10px]">
            <span className="text-muted-foreground">{bonusLabel(avatar.bonusKey)}: </span>
            <span className={BONUS_TONE[avatar.bonusKey] ?? "text-foreground"}>
              {avatar.bonus}
            </span>
          </p>
        </div>
      ) : (
        <span className="text-[10px] text-muted-foreground">Empty</span>
      )}
    </div>
  );
}

function EquipmentList() {
  const { raw } = useDiver();
  const equippedCount = Object.values(raw.items).filter(Boolean).length;

  return (
    <div className="flex h-full flex-col gap-2">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Equipped <span className="text-glow">{equippedCount}</span>
        <span className="text-muted-foreground"> / 5</span>
      </p>
      <div className="grid flex-1 grid-rows-4 gap-2">
        {GEAR_SLOTS.map((slot) => (
          <GearSlot key={slot} slot={slot} item={raw.items[slot]} />
        ))}
      </div>
    </div>
  );
}

function EquipmentActions() {
  return (
    <div className="flex flex-col gap-2">
      <Link
        to="/game/inventory"
        className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-glow/60 bg-glow/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-glow transition hover:bg-glow/20"
      >
        <Wrench className="h-3.5 w-3.5" /> Inventory
      </Link>
      <ShopDialog
        trigger={
          <button
            type="button"
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-coral/60 bg-coral/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-coral transition hover:bg-coral/20"
          >
            <Store className="h-3.5 w-3.5" /> Shop
          </button>
        }
      />
    </div>
  );
}


function GearSlot({
  slot,
  item,
}: {
  slot: SlotKey;
  item: { id: string; name: string; bonusKey: string; bonus: string } | undefined;
}) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border/50 bg-abyss-deep/50 p-2">
      <div className="grid h-9 w-9 flex-shrink-0 place-items-center rounded border border-border/50 bg-gradient-to-br from-glow/20 to-coral/20 text-[9px] font-bold text-foreground/80">
        {SLOT_SHORT[slot]}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-foreground">
            {SLOT_DISPLAY[slot]}
          </span>
          {item ? (
            <span className="rounded bg-abyss-deep/80 px-1 py-0.5 text-[9px] font-mono text-muted-foreground">
              #{item.id}
            </span>
          ) : null}
        </div>

        {item ? (
          <p className="mt-0.5 text-[10px]">
            <span className="text-muted-foreground">{bonusLabel(item.bonusKey)}: </span>
            <span className={`font-semibold ${BONUS_TONE[item.bonusKey] ?? "text-foreground"}`}>
              {item.bonus}
            </span>
          </p>
        ) : (
          <p className="mt-0.5 text-[10px] text-muted-foreground">Empty slot</p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Left column — vault / mining / claim
// ---------------------------------------------------------------------------
function VaultPanel() {
  const view = useDiver();
  const actions = useDiverActions();
  const { raw } = view;

  return (
    <section className="rounded-lg border border-border/60 bg-card/60 p-4 backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Vault
          </p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-foreground">
            {dec(view.claimablePearl)}{" "}
            <span className="text-sm font-semibold text-muted-foreground">CROWN</span>
          </p>
        </div>
        <Send className="h-4 w-4 flex-shrink-0 text-muted-foreground/40" />
      </div>

      <div className="mt-3 text-[11px]">
        <div className="rounded-md border border-border/50 bg-abyss-deep/50 px-3 py-2">
          <p className="text-muted-foreground">Tithe Rate</p>
          <p className="font-semibold tabular-nums text-foreground">
            {dec(view.mineRatePerHour)}/h
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">
          Claims: {view.claimCharges.current}/{view.claimCharges.max} · next{" "}
          {countdown(view.claimCharges.nextInMs)}
        </span>
        <button
          type="button"
          onClick={() => notify(actions.claim())}
          className="rounded-md border border-glow/60 px-5 py-1.5 text-xs font-bold uppercase tracking-wider text-glow transition hover:bg-glow/10"
        >
          Claim
        </button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Right column — stat cards
// ---------------------------------------------------------------------------
function RightStats() {
  const view = useDiver();
  const actions = useDiverActions();
  const { raw } = view;

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-stretch">
        <StatCard
          label="Treasury Cap"
          icon={<ChevronsUp className="h-4 w-4" />}
          value={fmt(view.vaultCap)}
          footer={
            <div className="space-y-0.5 text-[11px] text-muted-foreground">
              <p>
                <StatPctModal kind="current" stat={raw.stats.dodge} /> Dodge
              </p>
              <p>
                <StatPctModal kind="fortune" stat={raw.stats.luck} /> Luck
              </p>
            </div>
          }
          action={
            <button
              type="button"
              onClick={() => notify(actions.upgradeVault(1000))}
              className="rounded-md border border-border/60 px-3 py-1.5 text-[11px] font-semibold text-foreground transition hover:bg-card/60"
            >
              Upgrade +1,000
            </button>
          }
        />

        <StatCard
          label="Favor"
          icon={<Award className="h-4 w-4" />}
          value={fmt(raw.favor)}
          footer={
            <p className="text-[11px] text-muted-foreground">
              <StatPctModal kind="strike" stat={raw.stats.crit} /> Crit
            </p>
          }
          action={
            <button
              type="button"
              onClick={() => notify(actions.gainBlessing(1000))}
              className="rounded-md border border-border/60 px-3 py-1.5 text-[11px] font-semibold text-foreground transition hover:bg-card/60"
            >
              Gain 1,000
            </button>
          }
        />
      </div>


      <StatCard
        label="Stewardship"
        icon={<Lightbulb className="h-4 w-4" />}
        value={String(raw.stats.engineering)}
        footer={
          <p className="text-[11px] text-muted-foreground">
            Tithe Rate: <span className="text-foreground">{dec(view.mineRatePerHour)}/h</span>
          </p>
        }
        action={
          <UpgradeButton
            cost={view.upgradeCost.husbandry}
            onClick={() => notify(actions.upgradeStat("husbandry"))}
          />
        }
      />

      <StatCard
        label="Attack"
        icon={<Crosshair className="h-4 w-4" />}
        value={dec(raw.stats.damage)}
        footer={<p className="text-[11px] text-muted-foreground">Upgrade +10</p>}
        action={
          <UpgradeButton
            cost={view.upgradeCost.tideStrength}
            onClick={() => notify(actions.upgradeStat("tideStrength"))}
          />
        }
      />

      <StatCard
        label="Defense"
        icon={<Shield className="h-4 w-4" />}
        value={dec(raw.stats.defense)}
        footer={<p className="text-[11px] text-muted-foreground">Upgrade +10</p>}
        action={
          <UpgradeButton
            cost={view.upgradeCost.shellArmor}
            onClick={() => notify(actions.upgradeStat("shellArmor"))}
          />
        }
      />
    </>
  );
}

function UpgradeButton({ cost, onClick }: { cost: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-md border border-glow/60 bg-glow/5 px-3 py-1.5 text-[11px] font-semibold text-glow transition hover:bg-glow/15"
    >
      Upgrade for {fmt(Math.ceil(cost))}
      <Zap className="h-3 w-3" />
    </button>
  );
}

/**
 * Inline "+X.XXX%" badge that opens the full stat breakdown table (the staged
 * value → percent curve) for Strike / Current / Fortune.
 */
function StatPctModal({ kind, stat }: { kind: StatTableKind; stat: number }) {
  const table = buildStatTable(kind);
  const current = statToPercent(kind, stat);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 align-middle text-glow transition hover:brightness-125"
        >
          <span className="font-semibold">+{current.toFixed(3)}%</span>
          <Info className="h-3 w-3 opacity-70" />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{STAT_TABLE_LABEL[kind]} Stats</DialogTitle>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto rounded-md border border-border/60">
          {table.map((row, i) => (
            <div
              key={row.value}
              className={`flex items-center justify-between px-4 py-2 text-sm ${
                i % 2 === 0 ? "bg-card/40" : ""
              }`}
            >
              <span className="font-medium tabular-nums text-foreground">
                {row.value.toLocaleString()}
              </span>
              <span className="tabular-nums text-glow">+{row.pct.toFixed(3)}%</span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Stat card
// ---------------------------------------------------------------------------
function StatCard({
  label,
  icon,
  value,
  footer,
  action,
  actionSub,
}: {
  label: string;
  icon: ReactNode;
  value: ReactNode;
  footer?: ReactNode;
  action?: ReactNode;
  actionSub?: string;
}) {
  return (
    <div className="relative flex h-full flex-col rounded-lg border border-border/60 bg-card/60 p-4 backdrop-blur">
      <div className="absolute right-3 top-3 text-muted-foreground/40">{icon}</div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-display text-3xl font-bold tabular-nums text-foreground">{value}</p>
      {footer ? <div className="mt-2 min-w-0">{footer}</div> : null}
      {action ? (
        <div className="mt-auto flex flex-col gap-1 pt-3">
          <div className="[&>*]:w-full [&>*]:justify-center">{action}</div>
          {actionSub ? (
            <span className="text-[10px] text-muted-foreground">{actionSub}</span>
          ) : null}
        </div>
      ) : null}

    </div>
  );
}



export const Route = createFileRoute("/game/")({
  head: () => ({
    meta: [
      { title: "Board — Aetheria" },
      {
        name: "description",
        content: "Player command board: vault, stats, equipped items, and battle targets.",
      },
    ],
  }),
  component: DashboardPage,
});
