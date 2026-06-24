import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "Codex — Mareth Wiki" },
      {
        name: "description",
        content:
          "The Mareth Codex: lore, mechanics, mining, raids, abyssal hunts, NFTs, and the six trenches of the sunken kingdoms.",
      },
      { property: "og:title", content: "Codex — Mareth Wiki" },
      {
        property: "og:description",
        content:
          "Everything a diver needs to survive the abyss — mining, raids, hunts, chests, trenches, and tokens.",
      },
    ],
  }),
  component: DocsPage,
});

type Section = {
  id: string;
  title: string;
  group: string;
};

const sections: Section[] = [
  { id: "overview", title: "Overview", group: "Welcome" },
  { id: "getting-started", title: "Getting Started", group: "Welcome" },
  { id: "wallet-and-gate", title: "Wallet & Token Gate", group: "Welcome" },

  { id: "tokens", title: "$PEARL & $BIOLUMEN", group: "Economy" },
  { id: "deposits-withdrawals", title: "Deposits & Withdrawals", group: "Economy" },
  { id: "sinks", title: "Where Tokens Go", group: "Economy" },

  { id: "mining", title: "Mining (Husbandry)", group: "Gameplay" },
  { id: "claims", title: "Claims", group: "Gameplay" },
  { id: "stats", title: "Stat Upgrades", group: "Gameplay" },
  { id: "raids", title: "Raids (PvP)", group: "Gameplay" },
  { id: "hunts", title: "Abyssal Hunts", group: "Gameplay" },
  { id: "quests", title: "Quests", group: "Gameplay" },

  { id: "trenches", title: "The Six Trenches", group: "World" },
  { id: "bosses", title: "Leviathans", group: "World" },

  { id: "chests", title: "Chests", group: "Loot" },
  { id: "items", title: "Items & Slots", group: "Loot" },
  { id: "salvage-forge", title: "Salvage & Forge", group: "Loot" },
  { id: "consumables", title: "Wards & Focus", group: "Loot" },

  { id: "market", title: "Marketplace", group: "Meta" },
  { id: "leaderboards", title: "Leaderboards", group: "Meta" },
  { id: "faq", title: "FAQ", group: "Meta" },
];

const groupOrder = ["Welcome", "Economy", "Gameplay", "World", "Loot", "Meta"];

function DocsPage() {
  const [active, setActive] = useState<string>("overview");
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <DocsHeader onMenu={() => setNavOpen((v) => !v)} />
      <div className="mx-auto flex max-w-7xl gap-8 px-4 sm:px-6 lg:px-8">
        <DocsSidebar active={active} open={navOpen} onClose={() => setNavOpen(false)} />
        <main className="min-w-0 flex-1 py-10 lg:py-16">
          <DocsHero />
          <DocsContent />
        </main>
        <DocsToc active={active} />
      </div>
      <DocsFooter />
    </div>
  );
}

function DocsHeader({ onMenu }: { onMenu: () => void }) {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-abyss-grad/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            onClick={onMenu}
            className="grid h-9 w-9 place-items-center rounded-md border border-border bg-trench/60 text-foreground lg:hidden"
            aria-label="Toggle navigation"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
              <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
            </svg>
          </button>
          <Link to="/" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-md border border-glow/40 bg-abyss text-glow shadow-glow">
              <TridentIcon className="h-5 w-5" />
            </div>
            <div className="font-display text-sm font-bold leading-none tracking-widest">
              <div>MARETH</div>
              <div className="text-[10px] font-normal tracking-[0.3em] text-pearl">CODEX</div>
            </div>
          </Link>
        </div>
        <nav className="hidden items-center gap-8 md:flex">
          <Link to="/" className="text-sm font-medium text-muted-foreground transition hover:text-glow">
            Home
          </Link>
          <a href="#getting-started" className="text-sm font-medium text-muted-foreground transition hover:text-glow">
            Getting Started
          </a>
          <a href="#hunts" className="text-sm font-medium text-muted-foreground transition hover:text-glow">
            Hunts
          </a>
          <a href="#trenches" className="text-sm font-medium text-muted-foreground transition hover:text-glow">
            Trenches
          </a>
        </nav>
        <Link
          to="/login"
          className="inline-flex items-center gap-2 rounded-md border border-glow bg-gradient-to-b from-glow to-glow-soft px-5 py-2 font-display text-xs font-bold tracking-widest text-abyss-deep shadow-glow transition hover:brightness-110"
        >
          PLAY
        </Link>
      </div>
    </header>
  );
}

function DocsSidebar({
  active,
  open,
  onClose,
}: {
  active: string;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-abyss-deep/80 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 transform border-r border-border bg-abyss-deep transition-transform lg:sticky lg:top-16 lg:z-0 lg:h-[calc(100vh-4rem)] lg:w-64 lg:translate-x-0 lg:border-r-0 lg:bg-transparent ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-full overflow-y-auto px-4 py-8 lg:px-2 lg:py-10">
          {groupOrder.map((group) => (
            <div key={group} className="mb-6">
              <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.25em] text-glow/80">
                {group}
              </div>
              <ul className="space-y-0.5">
                {sections
                  .filter((s) => s.group === group)
                  .map((s) => {
                    const isActive = active === s.id;
                    return (
                      <li key={s.id}>
                        <a
                          href={`#${s.id}`}
                          onClick={onClose}
                          className={`block rounded-md border-l-2 px-3 py-1.5 text-sm transition ${
                            isActive
                              ? "border-glow bg-trench/60 font-semibold text-glow"
                              : "border-transparent text-muted-foreground hover:border-glow/40 hover:bg-trench/30 hover:text-foreground"
                          }`}
                        >
                          {s.title}
                        </a>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}

function DocsToc({ active }: { active: string }) {
  return (
    <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 py-10 xl:block">
      <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.25em] text-pearl">On this page</div>
      <ul className="space-y-1 border-l border-border pl-3">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              className={`block py-1 text-xs transition ${
                active === s.id
                  ? "font-semibold text-glow"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function DocsHero() {
  return (
    <div className="relative mb-12 overflow-hidden rounded-2xl border border-glow/30 bg-card p-8 shadow-deep">
      <div className="absolute -left-20 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-glow/20 blur-3xl" />
      <div className="absolute -right-20 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-pearl/15 blur-3xl" />
      <div className="relative">
        <div className="text-xs font-semibold uppercase tracking-[0.3em] text-glow">The Codex</div>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          A diver's guide to the abyss
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Every formula, every drop rate, every cooldown. Everything you need to descend with intent
          and surface with $PEARL.
        </p>
      </div>
    </div>
  );
}

function DocsContent() {
  return (
    <article className="prose prose-invert max-w-none">
      <Section id="overview" title="Overview" group="Welcome">
        <p>
          <strong>Mareth — Kingdoms of the Abyss</strong> is an on-chain idle RPG built on Solana.
          Your reef mines <Glow>$PEARL</Glow> while you sleep, your war pod hunts leviathans in the
          trenches, and every chest you crack is a Solana NFT. There is no registration, no
          middleman, and no signed transaction for gameplay — just deposit, dive, and surface.
        </p>
        <Callout tone="glow" title="The pitch in one sentence">
          Hold 1,000 <Glow>$PEARL</Glow>, claim a diver, and the trench is yours.
        </Callout>
      </Section>

      <Section id="getting-started" title="Getting Started" group="Welcome">
        <ol>
          <li>Acquire at least <strong>1,000 $PEARL</strong> on pump.fun.</li>
          <li>Connect Phantom or Solflare on the <Link to="/login" className="text-glow underline">Play</Link> screen.</li>
          <li>Sign the challenge message — no gas, no on-chain tx.</li>
          <li>Pick a unique username (3–20 characters, letters / numbers / underscore).</li>
          <li>You're a diver. Your reef begins mining immediately.</li>
        </ol>
      </Section>

      <Section id="wallet-and-gate" title="Wallet & Token Gate" group="Welcome">
        <p>
          Access to Mareth is gated by holding <strong>≥ 1,000 $PEARL</strong>. Your balance is
          checked when you log in and re-checked every 10 minutes by the gate sweeper. If your
          balance falls below 1,000, access is revoked until you top up.
        </p>
        <ul>
          <li>Login is a <strong>SIWS-style signed message</strong> — no gas, no broadcast.</li>
          <li>Token balance is summed across <em>all</em> token accounts the wallet owns.</li>
          <li>Sessions are JWTs valid for 7 days; signing out clears the token.</li>
        </ul>
      </Section>

      <Section id="tokens" title="$PEARL & $BIOLUMEN" group="Economy">
        <Table
          head={["Token", "Where it lives", "What it's for"]}
          rows={[
            ["$PEARL", "Solana SPL token (pump.fun)", "Mining yield, upgrades, chest buys, staking, withdrawals"],
            ["$BIOLUMEN", "In-game ledger (DB only)", "Pays the cost to start an Abyssal Hunt — earned by salvaging items"],
          ]}
        />
        <p>
          $PEARL is real. $BIOLUMEN is a closed-loop in-game currency: you only produce it by
          salvaging items, and you only spend it on hunts. It never leaves your account.
        </p>
      </Section>

      <Section id="deposits-withdrawals" title="Deposits & Withdrawals" group="Economy">
        <p>
          Two — and only two — wallet-signed transactions exist in Mareth:
        </p>
        <ul>
          <li><strong>Deposit:</strong> you transfer $PEARL to the game treasury. The Helius webhook detects it and credits your in-game balance idempotently.</li>
          <li><strong>Withdrawal:</strong> the treasury signs an SPL transfer back to your wallet. If it fails, the in-game debit is refunded.</li>
        </ul>
        <Callout tone="pearl" title="Withdrawal rate-limit">
          One withdrawal per minute, max 5 pending. Treasury fails closed when its $PEARL balance
          is below the requested amount.
        </Callout>
      </Section>

      <Section id="sinks" title="Where Tokens Go" group="Economy">
        <p>
          Every in-game sink <strong>burns from the treasury</strong> rather than transferring to a
          burn address. Sinks include:
        </p>
        <ul>
          <li>Husbandry / Strength / Shell upgrades</li>
          <li>Buying Chests</li>
          <li>Contributing Depth Blessing (1 $PEARL = 1 Depth)</li>
          <li>Starting quests</li>
          <li>Abyssal Hunts (paid in $BIOLUMEN, not $PEARL)</li>
        </ul>
      </Section>

      <Section id="mining" title="Mining (Husbandry)" group="Gameplay">
        <p>
          Your reef mines $PEARL passively. Yield scales with your <strong>Husbandry</strong> stat,
          softcapped at level 333. Level 1 Husbandry produces <strong>8 $PEARL / day</strong>.
        </p>
        <Table
          head={["Husbandry", "≈ $PEARL / day"]}
          rows={[
            ["1", "8"],
            ["10", "242"],
            ["50", "5,202"],
            ["100", "20,402"],
            ["333", "223,112"],
          ]}
        />
        <Callout tone="coral" title="Decay">
          Skip a day and yield drops 10% per week, floored at 25%. Any sink action (upgrade, chest
          buy, hunt, quest start, forge) resets the decay timer.
        </Callout>
      </Section>

      <Section id="claims" title="Claims" group="Gameplay">
        <p>
          Mined $PEARL sits in your reef until claimed. You have up to <strong>5 claim charges</strong>,
          regenerating <strong>+1 every 30 minutes</strong>. Claiming triggers a treasury-signed
          transfer of the owed $PEARL to your wallet's $PEARL ATA.
        </p>
        <p>
          Your reef has a <strong>stash cap</strong> equal to your staked $PEARL + 1. Unclaimed
          yield past the cap is lost — stake more, or claim more often.
        </p>
      </Section>

      <Section id="stats" title="Stat Upgrades" group="Gameplay">
        <Table
          head={["Stat", "Cost formula", "Per upgrade"]}
          rows={[
            ["Husbandry", "current²", "+1"],
            ["Strength", "(current / 10)²", "+10"],
            ["Shell", "(current / 10)²", "+10"],
            ["Depth Blessing", "1 $PEARL = 1 Depth", "+qty"],
          ]}
        />
        <p>
          Costs paid from your in-game $PEARL balance — never on-chain. Each upgrade resets mining
          decay and grants experience equal to its cost.
        </p>
      </Section>

      <Section id="raids" title="Raids (PvP)" group="Gameplay">
        <p>
          You get up to <strong>8 attack charges</strong>, regenerating +1 every 30 minutes. To
          raid, your <strong>Strength</strong> must exceed your target's <strong>Shell</strong> — or
          you must consume a <strong>Focus</strong> charm to bypass.
        </p>
        <ol>
          <li><strong>Dodge check</strong> — target's Current stat = % chance to evade.</li>
          <li><strong>Steal roll</strong> — Strike (crit) raises the floor; max 100% of stash.</li>
          <li><strong>Cap</strong> — never steal more than the target holds, or overflow your own stash.</li>
        </ol>
        <Callout tone="coral" title="Shields & cooldowns">
          New players get a 24h shield. Each target has a 60-second cooldown between raids. An
          active <strong>Ward</strong> consumable blocks all incoming attacks.
        </Callout>
      </Section>

      <Section id="hunts" title="Abyssal Hunts" group="Gameplay">
        <p>
          Spend $BIOLUMEN to dive on a leviathan in any unlocked trench. 4h cooldown per trench.
          The roll vs your <strong>Fortune</strong> stat determines hit or miss:
        </p>
        <ul>
          <li><strong>Hit:</strong> the leviathan drops a Chest or a Consumable.</li>
          <li><strong>Miss:</strong> you surface with Shards — common, uncommon, rare, epic, or legendary.</li>
        </ul>
        <p>
          Every hunt grants +100 experience and resets your decay timer. Drop tables sharpen as you
          descend — Sunspire yields more legendaries, but Tidewreck halves your luck modifier on
          shard rolls.
        </p>
      </Section>

      <Section id="quests" title="Quests" group="Gameplay">
        <p>
          Daily missions drawn from a hand-authored pool. Pay a $PEARL starter cost, wait the
          quest's timer, then collect rewards: more $PEARL, NFT drops, or Shards. Quest progress
          is fully replayable from the action log.
        </p>
      </Section>

      <Section id="trenches" title="The Six Trenches" group="World">
        <Table
          head={["Trench", "Level band", "Mood"]}
          rows={[
            ["Tidewreck", "Lv. 1–9", "Shallow training grounds"],
            ["Lumengrove", "Lv. 10–24", "Bioluminescent kelp spires"],
            ["Maelstrom", "Lv. 25–44", "Constant currents and chaos"],
            ["Voidshelf", "Lv. 45–69", "The edge of the continental drop"],
            ["Cradle", "Lv. 70–89", "Ancient leviathan nursery"],
            ["Sunspire", "Lv. 90+", "Hydrothermal cathedrals of the deep"],
          ]}
        />
      </Section>

      <Section id="bosses" title="Leviathans" group="World">
        <p>
          Each trench is haunted by a roster of leviathans, unlocked by player level and Depth
          Blessing thresholds. Their drop tables sharpen with depth — but so do their teeth.
        </p>
      </Section>

      <Section id="chests" title="Chests" group="Loot">
        <p>
          Chests drop from hunts and can be purchased with $PEARL. They are minted as
          <strong> Bubblegum compressed NFTs</strong> — yours to hold, trade, or open. Opening a
          chest mints a real Metaplex NFT of the rolled item.
        </p>
      </Section>

      <Section id="items" title="Items & Slots" group="Loot">
        <Table
          head={["Slot", "Boosts"]}
          rows={[
            ["Diver (avatar)", "Cosmetic + base stat seed"],
            ["Coral Armor", "Shell, Vitality"],
            ["Trident", "Strength, Strike"],
            ["Totem", "Fortune, Depth Blessing"],
            ["Submersible", "Stash size, Current"],
          ]}
        />
        <p>
          Each item rolls attributes within a rarity-gated range. Five slots in total — pick the
          loadout that suits your trench.
        </p>
      </Section>

      <Section id="salvage-forge" title="Salvage & Forge" group="Loot">
        <p>
          <strong>Salvage</strong> destroys an item and credits $BIOLUMEN proportional to its
          rarity. <strong>Forge</strong> combines duplicates of the same slot/rarity to roll a
          higher-tier item, burning the inputs on-chain.
        </p>
      </Section>

      <Section id="consumables" title="Wards & Focus" group="Loot">
        <Table
          head={["Consumable", "Effect"]}
          rows={[
            ["Ward (Protection)", "Blocks all incoming raids for the duration"],
            ["Focus", "Bypass Shell + Current checks for one attack"],
            ["Attack / Claim / Rage", "Restores charges or boosts a single action"],
          ]}
        />
      </Section>

      <Section id="market" title="Marketplace" group="Meta">
        <p>
          List items for $PEARL. Listings escrow the NFT to the treasury until sold or delisted.
          A small fee is sent to the leaderboard reward pool.
        </p>
      </Section>

      <Section id="leaderboards" title="Leaderboards" group="Meta">
        <p>
          Six trenches, six leaderboards, paid from a dedicated <strong>Leaderboard Treasury</strong>
          every 15 minutes. Top divers split a $PEARL pot scaled by their Depth Blessing
          contributions for the season.
        </p>
      </Section>

      <Section id="faq" title="FAQ" group="Meta">
        <FAQ
          q="Do I sign every action on-chain?"
          a="No. The only wallet-signed transactions are your deposit to the treasury and the withdrawal back out. Every in-game action is a server function backed by the treasury."
        />
        <FAQ
          q="What happens if my $PEARL balance drops below 1,000?"
          a="The gate sweeper (every 10 minutes) flips your access flag off. Mining pauses, raids are blocked, but your stash and items are preserved. Top up to restore access."
        />
        <FAQ
          q="Can I lose my NFTs?"
          a="Only by salvaging or forging them yourself. NFTs are real Solana assets — Mareth never moves them without your action."
        />
        <FAQ
          q="Is $BIOLUMEN a token?"
          a="No. It's an in-game ledger value, earned only by salvaging items and spent only on Abyssal Hunts. It never leaves your account."
        />
        <FAQ
          q="What's the withdrawal limit?"
          a="One withdrawal per minute, up to 5 pending. If the treasury is short, the withdrawal fails closed and your in-game balance stays intact."
        />
      </Section>

      <div className="mt-16 rounded-2xl border border-glow/30 bg-card p-8 text-center shadow-deep">
        <div className="text-xs font-semibold uppercase tracking-[0.3em] text-pearl">Ready?</div>
        <h2 className="mt-2 font-display text-3xl font-bold">The abyss is waiting.</h2>
        <Link
          to="/login"
          className="mt-6 inline-flex items-center gap-2 rounded-md border border-glow bg-gradient-to-b from-glow to-glow-soft px-7 py-3 font-display text-sm font-bold tracking-[0.25em] text-abyss-deep shadow-glow transition hover:brightness-110"
        >
          DESCEND
        </Link>
      </div>
    </article>
  );
}

function Section({
  id,
  title,
  group,
  children,
}: {
  id: string;
  title: string;
  group: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border/60 py-10 first:border-t-0 first:pt-0">
      <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-glow/80">{group}</div>
      <h2 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      <div className="mt-5 space-y-4 text-muted-foreground [&_li]:leading-relaxed [&_p]:leading-relaxed [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

function Glow({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-glow">{children}</span>;
}

function Callout({
  tone,
  title,
  children,
}: {
  tone: "glow" | "pearl" | "coral";
  title: string;
  children: React.ReactNode;
}) {
  const toneClass =
    tone === "pearl"
      ? "border-pearl/40 bg-pearl/5"
      : tone === "coral"
      ? "border-coral/40 bg-coral/5"
      : "border-glow/40 bg-glow/5";
  const labelClass =
    tone === "pearl" ? "text-pearl" : tone === "coral" ? "text-coral" : "text-glow";
  return (
    <div className={`my-5 rounded-xl border ${toneClass} p-5`}>
      <div className={`text-[10px] font-bold uppercase tracking-[0.25em] ${labelClass}`}>{title}</div>
      <div className="mt-2 text-sm text-foreground/90">{children}</div>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="my-5 overflow-x-auto rounded-xl border border-border bg-card/60">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-trench/40">
            {head.map((h) => (
              <th key={h} className="px-4 py-3 text-left font-display text-xs font-bold uppercase tracking-widest text-glow">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border/60 last:border-b-0 transition hover:bg-trench/30">
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-3 text-foreground/90">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FAQ({ q, a }: { q: string; a: string }) {
  return (
    <details className="group my-3 rounded-lg border border-border bg-card/60 p-4 transition hover:border-glow/40">
      <summary className="cursor-pointer list-none font-semibold text-foreground">
        <span className="mr-2 text-glow">▸</span>
        {q}
      </summary>
      <p className="mt-3 pl-5 text-sm text-muted-foreground">{a}</p>
    </details>
  );
}

function DocsFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-abyss-deep">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
        <div className="font-display tracking-widest">MARETH CODEX © {new Date().getFullYear()}</div>
        <div className="flex items-center gap-5">
          <Link to="/" className="hover:text-glow">Home</Link>
          <Link to="/login" className="hover:text-glow">Play</Link>
          <a href="#overview" className="hover:text-glow">Top</a>
        </div>
      </div>
    </footer>
  );
}

function TridentIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 2v20" />
      <path d="M5 6v3a7 7 0 0 0 14 0V6" />
      <path d="M5 6l-2 2" />
      <path d="M19 6l2 2" />
      <path d="M9 22h6" />
    </svg>
  );
}
