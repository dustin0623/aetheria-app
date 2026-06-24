/**
 * Phase 13 — shared layout for `/game/*` routes.
 *
 * Inspired by the AFK-Heroes screenshot the user shared:
 *   - Top bar with brand, primary nav, and live balance pills.
 *   - Left "Diver Status" sidebar with portrait, level, HP/XP bars and
 *     a stat grid (mirrors the Aetheria stats the gameplay logic uses).
 *   - Main content slot for each route.
 *
 * Inventory / quests / abyss intentionally render in their own routes
 * (linked from the top nav), not in this shell.
 *
 * Data here is presentational stub data so the route shells render in
 * isolation. Server-function wiring (login-player profile, mining /
 * staking / battle queries) is a follow-up sub-phase.
 */
import { Link, type LinkOptions, useNavigate } from "@tanstack/react-router";
import { useState, type ComponentType, type ReactNode } from "react";
import {
  Wallet,
  Settings,
  LogOut,
  Play,
  Backpack,
  Store,
  Trophy,
  ChevronDown,
  LayoutDashboard,
  Scroll,
  Waves,
  Menu,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useDiverSnapshot } from "@/lib/game/store";
import { useAuth } from "@/components/providers/auth-provider";

export interface DiverSnapshot {
  username: string;
  level: number;
  klass: string;
  zone: string;
  hp: { current: number; max: number };
  xp: { current: number; max: number };
  power: number;
  attack: number;
  defense: number;
  engineering: number;
  crit: number;
  dodge: number;
  luck: number;
  attackCharges: { current: number; max: number };
  claimCharges: { current: number; max: number };
  bossKeys: number;
  pearl: number;
  pearlStake: number;
  biolumen: number;
  walletShort: string;
}

export const DEMO_DIVER: DiverSnapshot = {
  username: "rhiaji",
  level: 48,
  klass: "Wandering Knight",
  zone: "Frostmark Reach",

  hp: { current: 12101, max: 12147 },
  xp: { current: 500630, max: 4571089 },
  power: 1272342,
  attack: 3632,
  defense: 170,
  engineering: 107,
  crit: 80,
  dodge: 18,
  luck: 165,
  attackCharges: { current: 6, max: 8 },
  claimCharges: { current: 3, max: 5 },
  bossKeys: 0,
  pearl: 689_261,
  pearlStake: 18_330,
  biolumen: 260_600,
  walletShort: "7nGq…4xPe",
};

type IconCmp = ComponentType<{ className?: string }>;
type NavLink = { label: string; to: LinkOptions["to"]; icon: IconCmp };

const PLAY_ITEMS: NavLink[] = [
  { label: "Board", to: "/game", icon: LayoutDashboard },
  { label: "Quests", to: "/game/quests", icon: Scroll },
  { label: "Realm", to: "/game/abyss", icon: Waves },
];

const NAV_LINKS: NavLink[] = [
  { label: "Inventory", to: "/game/inventory", icon: Backpack },
  { label: "Market", to: "/game/market", icon: Store },
  { label: "Leaderboard", to: "/game/leaderboard", icon: Trophy },
];

export function GameShell({
  diver,
  children,
  hideSidebar = false,
}: {
  diver?: DiverSnapshot;
  children: ReactNode;
  hideSidebar?: boolean;
}) {
  const live = useDiverSnapshot();
  const d = diver ?? live;
  return (
    <div className="relative min-h-screen overflow-hidden bg-abyss-deep text-foreground">
      {/* Aetheria-style subtle grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px)," +
            "linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          backgroundPosition: "center top",
          maskImage:
            "radial-gradient(ellipse at 50% 30%, rgba(0,0,0,0.9), rgba(0,0,0,0.4) 70%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse at 50% 30%, rgba(0,0,0,0.9), rgba(0,0,0,0.4) 70%, transparent 100%)",
        }}
      />
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-70">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 10%, color-mix(in oklab, var(--glow) 18%, transparent), transparent 60%)," +
              "radial-gradient(circle at 80% 90%, color-mix(in oklab, var(--coral) 12%, transparent), transparent 55%)",
          }}
        />
      </div>

      <TopBar diver={d} />

      {hideSidebar ? (
        <div className="mx-auto w-full max-w-[100rem] px-3 pb-6 pt-3 sm:px-4 lg:px-6">
          <main className="min-w-0">{children}</main>
        </div>
      ) : (
        <div className="mx-auto grid w-full max-w-[100rem] gap-4 px-3 pb-6 pt-3 sm:px-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:px-6">
          <DiverSidebar diver={d} />
          <main className="min-w-0">{children}</main>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Top bar
// ============================================================================
function TopBar({ diver }: { diver: DiverSnapshot }) {
  return (
    <header className="sticky top-0 z-30 bg-abyss-deep/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[100rem] items-center gap-2 px-3 sm:gap-3 sm:px-4 lg:h-16 lg:px-6">
        {/* Brand */}
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-md bg-gradient-to-br from-glow to-coral text-abyss-deep">
            <ShellIcon className="h-5 w-5" />
          </div>
          <span className="hidden font-display text-sm font-bold uppercase tracking-[0.18em] text-foreground sm:inline">
            Aetheria
          </span>
        </Link>

        {/* Desktop nav (lg+) */}
        <nav className="hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex">
          <PlayDropdown />
          {NAV_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.label}
                to={link.to}
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground transition hover:bg-card/60 hover:text-foreground data-[status=active]:bg-card data-[status=active]:text-glow"
                activeProps={{ "data-status": "active" } as Record<string, string>}
                activeOptions={{ exact: true }}
              >
                <Icon className="h-4 w-4" />
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right side */}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {/* Desktop: separate wallet + user dropdown */}
          <div className="hidden items-center gap-2 lg:flex">
            <WalletPopover diver={diver} />
            <UserDropdown diver={diver} />
          </div>
          {/* Mobile / tablet: consolidated sheet with address + nav */}
          <MobileNavSheet diver={diver} />
        </div>
      </div>
    </header>
  );
}

function PlayDropdown() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground transition hover:bg-card/60 hover:text-foreground"
        >
          <Play className="h-4 w-4" />
          Play
          <ChevronDown className="h-3 w-3 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={8}
        className="w-44 border-border/60 bg-abyss-deep/95 backdrop-blur-xl"
      >
        {PLAY_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <DropdownMenuItem key={item.label} asChild>
              <Link
                to={item.to}
                className="flex items-center gap-2 text-foreground focus:bg-accent focus:text-accent-foreground"
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileNavSheet({ diver }: { diver: DiverSnapshot }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const auth = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    auth.logout();
    close();
    navigate({ to: "/login" });
  };

  const sectionLabel =
    "px-2 pb-1.5 pt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground";
  const itemCls =
    "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-semibold text-foreground transition hover:bg-card/60 data-[status=active]:bg-card data-[status=active]:text-glow";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Open menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border/60 bg-card/60 text-foreground transition hover:bg-card lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-72 border-border/60 bg-abyss-deep/95 p-4 backdrop-blur-xl"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="font-display text-sm uppercase tracking-[0.18em] text-glow">
            Navigate
          </SheetTitle>
        </SheetHeader>

        {/* Consolidated user card */}
        <div className="mt-4 rounded-lg border border-border/60 bg-card/60 p-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-abyss-deep text-glow">
              <Wallet className="h-4 w-4" />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold text-foreground">
                {diver.username}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {diver.walletShort}
              </p>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="rounded-md border border-border/40 bg-abyss-deep/60 px-2 py-1.5">
              <p className="text-[9px] uppercase tracking-wider text-muted-foreground">
                Mana
              </p>
              <p className="text-xs font-semibold tabular-nums text-foreground">
                {fmt(diver.biolumen)}
              </p>
            </div>
            <div className="rounded-md border border-border/40 bg-abyss-deep/60 px-2 py-1.5">
              <p className="text-[9px] uppercase tracking-wider text-muted-foreground">
                Pearl
              </p>
              <p className="text-xs font-semibold tabular-nums text-pearl">
                {fmt(diver.pearl)}
              </p>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={close}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-card"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-semibold text-coral transition hover:bg-card"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>

        <nav className="mt-2 flex flex-col">
          <div className={sectionLabel}>Play</div>
          {PLAY_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={close}
                className={itemCls}
                activeProps={{ "data-status": "active" } as Record<string, string>}
                activeOptions={{ exact: true }}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}

          <div className={sectionLabel}>Menu</div>
          {NAV_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.label}
                to={link.to}
                onClick={close}
                className={itemCls}
                activeProps={{ "data-status": "active" } as Record<string, string>}
                activeOptions={{ exact: true }}
              >
                <Icon className="h-4 w-4" />
                {link.label}
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

function UserDropdown({ diver }: { diver: DiverSnapshot }) {
  const auth = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    auth.logout();
    navigate({ to: "/login" });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex max-w-[10rem] items-center gap-2 rounded-md border border-border/60 bg-card/60 px-2.5 py-1.5 text-xs transition hover:bg-card sm:max-w-none sm:px-3"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-glow" />
          <span className="truncate font-semibold text-foreground">{diver.username}</span>
          <span className="hidden text-muted-foreground sm:inline">{diver.walletShort}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-48 border-border/60 bg-abyss-deep/95 backdrop-blur-xl"
      >
        <DropdownMenuItem className="text-foreground focus:bg-accent focus:text-accent-foreground">
          <Settings className="h-4 w-4" />
          <span>Settings</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-border/40" />
        <DropdownMenuItem
          className="text-foreground focus:bg-accent focus:text-accent-foreground"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BalancePill({
  icon,
  value,
  label,
  tone,
}: {
  icon: ReactNode;
  value: string;
  label: string;
  tone: "muted" | "pearl" | "glow";
}) {
  const toneClass =
    tone === "pearl"
      ? "text-pearl"
      : tone === "glow"
        ? "text-glow"
        : "text-foreground";
  return (
    <div className="flex items-center gap-2 rounded-md border border-border/60 bg-card/60 px-3 py-1.5 text-xs">
      <span className={`grid h-5 w-5 place-items-center ${toneClass}`}>{icon}</span>
      <span className={`font-semibold tabular-nums ${toneClass}`}>{value}</span>
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

function WalletPopover({ diver }: { diver: DiverSnapshot }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Wallet"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border/60 bg-card/60 text-pearl transition hover:bg-card hover:text-glow"
        >
          <Wallet className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-64 border-border/60 bg-abyss-deep/95 p-3 backdrop-blur-xl"
      >
        <div className="mb-3 flex items-center gap-2 border-b border-border/40 pb-2">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-card/60 text-pearl">
            <Wallet className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <p className="text-xs font-semibold text-foreground">Wallet</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Your balances
            </p>
          </div>
        </div>
        <ul className="space-y-2 text-xs">
          <li className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-muted-foreground">
              <span className="grid h-5 w-5 place-items-center text-foreground">
                <CoinIcon />
              </span>
              MANA
            </span>
            <span className="font-semibold tabular-nums text-foreground">
              {fmt(diver.biolumen)}
            </span>
          </li>
          <li className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-muted-foreground">
              <span className="grid h-5 w-5 place-items-center text-pearl">
                <PearlIcon />
              </span>
              CROWN
            </span>
            <span className="font-semibold tabular-nums text-pearl">
              {fmt(diver.pearl)}
            </span>
          </li>
        </ul>
      </PopoverContent>
    </Popover>
  );
}

// ============================================================================
// Diver sidebar
// ============================================================================
export function DiverSidebar({ diver: diverProp }: { diver?: DiverSnapshot }) {
  const live = useDiverSnapshot();
  const diver = diverProp ?? live;
  const hpPct = pct(diver.hp.current, diver.hp.max);
  const xpPct = pct(diver.xp.current, diver.xp.max);

  return (
    <aside className="space-y-3">
      <section className="rounded-lg border border-border/60 bg-card/70 p-3 shadow-[0_0_40px_-20px_var(--glow)]">
        <header className="flex items-center justify-between gap-2 border-b border-border/40 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-glow">
          <span>◆ Merfolk Status</span>
          <span className="text-muted-foreground">Fast · Crit</span>
        </header>

        <div className="mt-3 flex items-center gap-3">
          <div className="relative grid h-14 w-14 place-items-center rounded-md border border-border/60 bg-abyss-deep">
            <DiverGlyph />
            <span className="absolute -bottom-1.5 right-1 rounded bg-coral px-1.5 py-0.5 text-[9px] font-bold text-abyss-deep">
              Lv {diver.level}
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {diver.username}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {diver.klass} · {diver.zone}
            </p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          <Bar
            label="HP"
            value={`${fmt(diver.hp.current)} / ${fmt(diver.hp.max)}`}
            pct={hpPct}
            tone="coral"
          />
          <Bar
            label="XP"
            value={`${fmt(diver.xp.current)} / ${fmt(diver.xp.max)}`}
            pct={xpPct}
            tone="glow"
          />
        </div>

        <div className="mt-3 rounded-md border border-border/50 bg-abyss-deep/60 p-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Power
          </p>
          <p className="font-display text-xl font-bold tabular-nums text-pearl">
            {fmt(diver.power)}
          </p>
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-2">
          <StatCell label="Attack" value={fmt(diver.attack)} />
          <StatCell label="Defense" value={fmt(diver.defense)} sub={`(-34%)`} />
          <StatCell label="Crit" value={`${diver.crit}%`} />
          <StatCell label="Crit Dmg" value={`3.00x`} />
          <StatCell label="Stewardship" value={fmt(diver.engineering)} />
          <StatCell label="Luck" value={`+${diver.luck}%`} />
          <StatCell
            label="Attacks"
            value={`${diver.attackCharges.current} / ${diver.attackCharges.max}`}
          />
          <StatCell
            label="Claims"
            value={`${diver.claimCharges.current} / ${diver.claimCharges.max}`}
          />
        </dl>
      </section>

      <section className="rounded-lg border border-border/60 bg-card/60 p-3">
        <header className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-foreground">
          <span>◆ Active Boosts</span>
          <span className="text-muted-foreground">0</span>
        </header>
        <p className="mt-2 text-[11px] text-muted-foreground">
          No boosts active — forge a shard or use a consumable to enable one.
        </p>
      </section>
    </aside>
  );
}

function Bar({
  label,
  value,
  pct,
  tone,
}: {
  label: string;
  value: string;
  pct: number;
  tone: "coral" | "glow";
}) {
  const fill = tone === "coral" ? "bg-coral" : "bg-glow";
  return (
    <div>
      <div className="flex items-baseline justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>{label}</span>
        <span className="tabular-nums text-foreground">{value}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-abyss-deep/80">
        <div
          className={`h-full ${fill}`}
          style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        />
      </div>
    </div>
  );
}

function StatCell({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-md border border-border/40 bg-abyss-deep/60 px-2 py-1.5">
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="text-sm font-semibold tabular-nums text-foreground">
        {value}{" "}
        {sub ? <span className="text-[10px] text-coral">{sub}</span> : null}
      </p>
    </div>
  );
}

// ============================================================================
// Full-width Diver Status panel used on the dashboard
// ============================================================================
export function DiverStatusPanel({
  diver: diverProp,
  children,
}: {
  diver?: DiverSnapshot;
  children: ReactNode;
}) {
  const live = useDiverSnapshot();
  const diver = diverProp ?? live;
  const hpPct = pct(diver.hp.current, diver.hp.max);
  const xpPct = pct(diver.xp.current, diver.xp.max);

  return (
    <section className="w-full rounded-lg border border-border/60 bg-card/70 p-4 shadow-[0_0_40px_-20px_var(--glow)]">
      <header className="mb-4 flex items-center justify-between gap-2 border-b border-border/40 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-glow">
        <span>◆ Merfolk Status</span>
        <span className="text-muted-foreground">Fast · Crit</span>
      </header>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="relative grid h-14 w-14 place-items-center rounded-md border border-border/60 bg-abyss-deep">
              <DiverGlyph />
              <span className="absolute -bottom-1.5 right-1 rounded bg-coral px-1.5 py-0.5 text-[9px] font-bold text-abyss-deep">
                Lv {diver.level}
              </span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {diver.username}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {diver.klass} · {diver.zone}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Bar
              label="HP"
              value={`${fmt(diver.hp.current)} / ${fmt(diver.hp.max)}`}
              pct={hpPct}
              tone="coral"
            />
            <Bar
              label="XP"
              value={`${fmt(diver.xp.current)} / ${fmt(diver.xp.max)}`}
              pct={xpPct}
              tone="glow"
            />
          </div>

          <div className="rounded-md border border-border/50 bg-abyss-deep/60 p-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Power
            </p>
            <p className="font-display text-xl font-bold tabular-nums text-pearl">
              {fmt(diver.power)}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-2">
            <StatCell label="Attack" value={fmt(diver.attack)} />
            <StatCell label="Defense" value={fmt(diver.defense)} sub={`(-34%)`} />
            <StatCell label="Crit" value={`${diver.crit}%`} />
            <StatCell label="Crit Dmg" value={`3.00x`} />
            <StatCell label="Stewardship" value={fmt(diver.engineering)} />
            <StatCell label="Luck" value={`+${diver.luck}%`} />
            <StatCell
              label="Attacks"
              value={`${diver.attackCharges.current} / ${diver.attackCharges.max}`}
            />
            <StatCell
              label="Claims"
              value={`${diver.claimCharges.current} / ${diver.claimCharges.max}`}
            />
          </dl>

          <section className="rounded-lg border border-border/60 bg-card/60 p-3">
            <header className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-foreground">
              <span>◆ Active Boosts</span>
              <span className="text-muted-foreground">0</span>
            </header>
            <p className="mt-2 text-[11px] text-muted-foreground">
              No boosts active — forge a shard or use a consumable to enable one.
            </p>
          </section>
        </div>

        <div className="grid content-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {children}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Shared building blocks for the routes
// ============================================================================
export function Panel({
  title,
  eyebrow,
  action,
  children,
  className = "",
}: {
  title: ReactNode;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-lg border border-border/60 bg-card/70 p-4 shadow-[0_0_40px_-30px_var(--glow)] ${className}`}
    >
      <header className="mb-3 flex items-center justify-between gap-3 border-b border-border/40 pb-2">
        <div>
          {eyebrow ? (
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-glow">
              {eyebrow}
            </p>
          ) : null}
          <h2 className="font-display text-base font-semibold text-foreground">
            {title}
          </h2>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  tone = "glow",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  tone?: "glow" | "coral";
}) {
  const cls =
    tone === "coral"
      ? "from-coral to-pearl text-abyss-deep"
      : "from-glow to-glow-soft text-abyss-deep";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-r ${cls} px-4 py-2 text-xs font-bold uppercase tracking-wider shadow-[0_8px_24px_-12px_var(--glow)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-2 rounded-md border border-border/60 bg-card/60 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-foreground transition hover:border-glow/60 hover:text-glow disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function StatPill({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  tone?: "default" | "pearl" | "glow" | "coral";
}) {
  const toneClass =
    tone === "pearl"
      ? "text-pearl"
      : tone === "glow"
        ? "text-glow"
        : tone === "coral"
          ? "text-coral"
          : "text-foreground";
  return (
    <div className="rounded-md border border-border/50 bg-abyss-deep/60 p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={`font-display text-xl font-bold tabular-nums ${toneClass}`}>
        {value}
      </p>
    </div>
  );
}

// ============================================================================
// Helpers
// ============================================================================
export function fmt(n: number): string {
  if (Math.abs(n) >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  }
  return new Intl.NumberFormat("en-US").format(n);
}

function pct(c: number, m: number): number {
  if (!m) return 0;
  return (c / m) * 100;
}

// ============================================================================
// Icons (inline SVG — no extra deps)
// ============================================================================
function ShellIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path d="M12 3c5 4 7 9 6 14-4 1-9 1-13 0-1-5 2-10 7-14Z" />
      <path d="M12 3v18M6 8l12 8M6 16l12-8" />
    </svg>
  );
}

function CoinIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <circle cx="8" cy="8" r="6" opacity="0.3" />
      <circle cx="8" cy="8" r="3.5" />
    </svg>
  );
}

function PearlIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <circle cx="8" cy="8" r="5" />
      <circle cx="6" cy="6" r="1.5" fill="white" opacity="0.6" />
    </svg>
  );
}

function ShardIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <path d="M8 1 L13 7 L8 15 L3 7 Z" />
    </svg>
  );
}

function DiverGlyph() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9 text-glow" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <circle cx="16" cy="11" r="5" />
      <path d="M6 28c1-6 5-9 10-9s9 3 10 9" />
    </svg>
  );
}
