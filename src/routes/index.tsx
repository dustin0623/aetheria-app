import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import heroImg from "@/assets/aetheria-hero.jpg";
import featureKeep from "@/assets/aetheria-feature-keep.jpg";
import featureDelve from "@/assets/aetheria-feature-delve.jpg";
import featureReliquary from "@/assets/aetheria-feature-reliquary.jpg";
import featureHeralds from "@/assets/aetheria-feature-heralds.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Aetheria — Realms of the Sundered Crown" },
      {
        name: "description",
        content:
          "A pixel-art on-chain idle RPG. Hold $CROWN to raise your keep, delve the five realms, raid rival banners, and forge your claim to the Sundered Crown.",
      },
      { property: "og:title", content: "Aetheria — Realms of the Sundered Crown" },
      {
        property: "og:description",
        content:
          "Hold $CROWN. Delve the realms. Hunt the warlords. Reign over the Sundered Crown.",
      },
      { property: "og:image", content: heroImg },
      { name: "twitter:image", content: heroImg },
    ],
  }),
  component: Landing,
});

const CROWN_CA = "CROWNxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";

const PIXEL_IMG = "[image-rendering:pixelated]";

const stats = [
  { label: "TITHE POOL", value: "12.4M", suffix: "$CROWN" },
  { label: "MARKET CAP", value: "$184k", suffix: "" },
  { label: "TOKEN PRICE", value: "$0.000148", suffix: "" },
  { label: "KNIGHTS ONLINE", value: "1,204", suffix: "" },
  { label: "ACTIVE DELVES", value: "3,872", suffix: "" },
];

const features = [
  {
    title: "Idle Stewardship",
    body: "Fortify your keep and let your fiefdom tithe $CROWN while you sleep. Petition the king to scale yield per day.",
    img: featureKeep,
  },
  {
    title: "Realm Delves",
    body: "Muster a war-party and march on the warlords haunting the deepest realms. Boss-tier loot, boss-tier risk.",
    img: featureDelve,
  },
  {
    title: "Treasure Chests",
    body: "Crack open chests for Avatar, Weapon, Armor, Sigil, and Mount NFTs. Melt them for Crown Fragments or reforge at the Anvil.",
    img: featureReliquary,
  },
  {
    title: "Leaderboard",
    body: "Compete across the five realms for seasonal Royal Favor rewards paid in $CROWN.",
    img: featureHeralds,
  },
];

const realms = [
  { name: "Sylvanmere", level: "Lv. 1–14" },
  { name: "Lumengarde", level: "Lv. 15–29" },
  { name: "Frostmark", level: "Lv. 30–49" },
  { name: "Emberforge", level: "Lv. 50–74" },
  { name: "The Frontline", level: "Lv. 75+" },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <Hero />
      <TokenStrip />
      <StatGrid />
      <Features />
      <Realms />
      <CTA />
      <Footer />
    </div>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md border border-primary/40 bg-card text-primary shadow-[var(--shadow-crown)]">
            <CrownIcon className="h-5 w-5" />
          </div>
          <div className="font-display text-lg font-bold leading-none tracking-widest">
            <div>AETHERIA</div>
            <div className="text-[10px] font-normal tracking-[0.3em] text-muted-foreground">
              REALMS OF THE SUNDERED CROWN
            </div>
          </div>
        </Link>
        <nav className="hidden items-center gap-8 md:flex">
          <a href="#features" className="text-sm font-medium text-muted-foreground transition hover:text-primary">
            Features
          </a>
          <a href="#realms" className="text-sm font-medium text-muted-foreground transition hover:text-primary">
            Realms
          </a>
          <Link to="/docs" className="text-sm font-medium text-muted-foreground transition hover:text-primary">
            Codex
          </Link>
        </nav>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-md border border-primary/30 bg-card/60 px-3 py-1.5 text-xs lg:flex">
            <span className="font-semibold text-primary">$CROWN</span>
            <span className="text-muted-foreground">$0.000148</span>
            <span className="text-border">|</span>
            <span className="text-muted-foreground">MC</span>
            <span className="text-foreground">$184k</span>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-md border border-primary bg-gradient-to-b from-primary to-primary/80 px-5 py-2 font-display text-sm font-bold tracking-widest text-primary-foreground shadow-[var(--shadow-crown)] transition hover:brightness-110"
          >
            PLAY NOW
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section id="play" className="relative isolate overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <img
          src={heroImg}
          alt="The keep of Aetheria"
          width={1920}
          height={1280}
          className={`h-full w-full object-cover opacity-70 ${PIXEL_IMG}`}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/60 to-background" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,var(--background)_85%)]" />
      </div>

      {/* drifting torch-light orbs */}
      <div className="pointer-events-none absolute left-[10%] top-[30%] -z-10 h-40 w-40 rounded-full bg-primary/25 blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute right-[15%] top-[50%] -z-10 h-32 w-32 rounded-full bg-accent/20 blur-3xl animate-pulse [animation-delay:1.5s]" />

      <div className="mx-auto flex max-w-5xl flex-col items-center px-4 pb-32 pt-28 text-center sm:px-6 sm:pt-36 lg:px-8 lg:pb-44 lg:pt-44">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card/60 px-4 py-1.5 text-xs uppercase tracking-[0.25em] text-primary backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
          Pixel-art Idle RPG on Solana
        </div>
        <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight text-foreground sm:text-6xl lg:text-7xl">
          RAISE YOUR KEEP.
          <br />
          <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
            REIGN THE REALMS.
          </span>
        </h1>
        <p className="mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
          Hold <span className="font-semibold text-primary">1,000 $CROWN</span> to swear a banner. Your fiefdom
          tithes while you sleep, your war-party delves warlords on its own, and every chest you crack is a
          Solana NFT. No registration. No middlemen. Just the realm.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-md border border-primary bg-gradient-to-b from-primary to-primary/80 px-7 py-3 font-display text-sm font-bold tracking-[0.25em] text-primary-foreground shadow-[var(--shadow-crown)] transition hover:brightness-110"
          >
            ENTER AETHERIA
          </Link>
          <Link
            to="/docs"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-card/60 px-7 py-3 font-display text-sm font-bold tracking-[0.25em] text-foreground backdrop-blur transition hover:border-primary/60 hover:text-primary"
          >
            READ THE CODEX
          </Link>
        </div>
      </div>
    </section>
  );
}

function TokenStrip() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CROWN_CA);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* noop */
    }
  };
  return (
    <section className="relative mx-auto -mt-16 max-w-4xl px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-primary/30 bg-card/80 px-4 py-3 shadow-[var(--shadow-crown)] backdrop-blur-xl sm:flex-row sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="rounded bg-primary/15 px-2 py-1 font-display text-xs font-bold tracking-widest text-primary">
            $CROWN CA
          </span>
          <code className="truncate font-mono text-xs text-muted-foreground sm:text-sm">{CROWN_CA}</code>
        </div>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/60 hover:text-primary"
        >
          {copied ? "Copied ✓" : "⧉ Copy"}
        </button>
      </div>
    </section>
  );
}

function StatGrid() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div
            key={s.label}
            className="group relative overflow-hidden rounded-lg border border-border bg-card/60 p-5 backdrop-blur transition hover:border-primary/50 hover:bg-card"
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent opacity-60" />
            <div className="font-display text-2xl font-bold text-primary sm:text-3xl">
              {s.value}
            </div>
            {s.suffix && <div className="mt-0.5 text-[10px] font-semibold text-accent">{s.suffix}</div>}
            <div className="mt-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {s.label}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Features() {
  return (
    <section id="features" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
      <div className="mb-14 text-center">
        <div className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">What awaits the brave</div>
        <h2 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          A living realm that plays itself
        </h2>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {features.map((f, i) => (
          <article
            key={f.title}
            className="group relative overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-crown)] transition hover:border-primary/60"
          >
            <div className="relative aspect-[16/10] overflow-hidden">
              <img
                src={f.img}
                alt={f.title}
                width={800}
                height={500}
                loading="lazy"
                className={`h-full w-full object-cover transition duration-700 group-hover:scale-105 ${PIXEL_IMG}`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" />
              <div className="absolute left-4 top-4 inline-flex h-8 items-center rounded-md border border-primary/40 bg-background/70 px-3 font-display text-[10px] font-bold tracking-widest text-primary backdrop-blur">
                0{i + 1}
              </div>
            </div>
            <div className="p-6">
              <h3 className="font-display text-2xl font-bold tracking-tight">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Realms() {
  return (
    <section id="realms" className="relative overflow-hidden border-y border-border bg-[var(--gradient-keep)]">
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="mb-14 max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">The Five Realms</div>
          <h2 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Five realms. One crown.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Every realm raises the stakes — and the loot pool. March deeper or fortify the ground you hold.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {realms.map((t, i) => (
            <div
              key={t.name}
              className="group relative overflow-hidden rounded-lg border border-border bg-card/60 p-5 backdrop-blur transition hover:-translate-y-1 hover:border-primary/60 hover:shadow-[var(--shadow-crown)]"
            >
              <div className="font-display text-xs font-bold tracking-[0.25em] text-primary/70">
                REALM 0{i + 1}
              </div>
              <div className="mt-2 font-display text-xl font-bold">{t.name}</div>
              <div className="mt-1 text-xs text-muted-foreground">{t.level}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section className="relative mx-auto my-24 max-w-5xl overflow-hidden rounded-3xl border border-primary/30 bg-card px-6 py-16 text-center shadow-[var(--shadow-crown)] sm:px-12">
      <div className="absolute -left-20 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full bg-primary/20 blur-3xl" />
      <div className="absolute -right-20 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full bg-accent/15 blur-3xl" />
      <div className="relative">
        <h2 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          The throne stands empty.
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
          Hold 1,000 $CROWN, claim a banner, and the realm is yours.
        </p>
        <Link
          to="/login"
          className="mt-8 inline-flex items-center gap-2 rounded-md border border-primary bg-gradient-to-b from-primary to-primary/80 px-8 py-3 font-display text-sm font-bold tracking-[0.25em] text-primary-foreground shadow-[var(--shadow-crown)] transition hover:brightness-110"
        >
          ASCEND
        </Link>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
        <div className="font-display tracking-widest">
          AETHERIA © {new Date().getFullYear()}
        </div>
        <div className="flex items-center gap-5">
          <Link to="/login" className="hover:text-primary">Play</Link>
          <Link to="/docs" className="hover:text-primary">Codex</Link>
          <a href="#features" className="hover:text-primary">Features</a>
          <a href="#realms" className="hover:text-primary">Realms</a>
          <a href="#" className="hover:text-primary">X / Twitter</a>
          <a href="#" className="hover:text-primary">Discord</a>
        </div>
      </div>
    </footer>
  );
}

function CrownIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 8l4 5 5-8 5 8 4-5-2 12H5L3 8z" />
      <path d="M5 20h14" />
    </svg>
  );
}
