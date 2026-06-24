/**
 * Abyss — trench boss-fight carousel inspired by Aetheria's trenches view.
 *
 * Full-bleed trench hero, slide indicators along the top, prev/next arrows,
 * bottom-left trench info (name, boss, lore, drop rates), bottom-right
 * "Scan Realm" CTA. "Info" button opens the Boss Fight Info modal.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { GameShell } from "@/components/game/GameShell";
import { toast } from "sonner";
import { useDiver, useDiverActions } from "@/lib/game/store";

import marethImg from "@/assets/trench-mareth.jpg";
import oceanaImg from "@/assets/trench-oceana.jpg";
import crystallisImg from "@/assets/trench-crystallis.jpg";
import frostheimImg from "@/assets/trench-frostheim.jpg";
import pyraxisImg from "@/assets/trench-pyraxis.jpg";
import arborealisImg from "@/assets/trench-arborealis.jpg";

interface Realm {
  id: string;
  name: string;
  boss: string;
  lore: string;
  art: string;
  minLevel: number;
  biolumenCost: number;
  rates: { uncommon: number; rare: number; epic: number; legendary: number };
  cratePct: number;
  potionPct: number;
}

const PLANETS: Realm[] = [
  {
    id: "mareth",
    name: "Aetheria",
    boss: "The Leviathan",
    lore: "Within the silt-choked shallows of Aetheria lies a terror whispered in hushed tones amongst the survivors — the Leviathan. A monstrous vestige of the world's drowning, it writhes beneath the seabed, a behemoth with scales like armored plates and a voracious maw lined with dagger-like teeth.",
    art: marethImg,
    minLevel: 1,
    biolumenCost: 1,
    rates: { uncommon: 95, rare: 3.5, epic: 1, legendary: 0.5 },
    cratePct: 10,
    potionPct: 90,
  },
  {
    id: "oceana",
    name: "Oceana",
    boss: "The Tidemaw",
    lore: "Deep in the heart of Oceana, a dangerous predator lurks beneath the currents. The Tidemaw is a fearsome creature, with scales as hard as steel and teeth as sharp as knives. Many brave divers have attempted to hunt the beast, but few have returned to tell the tale.",
    art: oceanaImg,
    minLevel: 4,
    biolumenCost: 2,
    rates: { uncommon: 92.6, rare: 4.7, epic: 1.7, legendary: 1 },
    cratePct: 24.9,
    potionPct: 75.1,
  },
  {
    id: "coralth",
    name: "Coralth",
    boss: "The Reef Tyrant",
    lore: "Coralth is a drowned cathedral of fused reef, its archways grown over the ribs of sunken fleets. The Reef Tyrant wears that coral as armor, fusing wreckage to its hide until no blade remembers where the creature ends and the ruin begins.",
    art: arborealisImg,
    minLevel: 8,
    biolumenCost: 3,
    rates: { uncommon: 90.2, rare: 5.9, epic: 2.3, legendary: 1.6 },
    cratePct: 28,
    potionPct: 72,
  },
  {
    id: "crystallis",
    name: "Crystallis",
    boss: "The Shardmaw",
    lore: "Spires of living crystal pulse with trapped bioluminescence on Crystallis. At their heart, the Shardmaw — a coiled predator forged of refracted hatred — strikes with edges that sever both armor and resolve. To approach it is to be cataloged, then cut.",
    art: crystallisImg,
    minLevel: 12,
    biolumenCost: 3,
    rates: { uncommon: 88, rare: 7, epic: 3.4, legendary: 1.6 },
    cratePct: 32.4,
    potionPct: 67.6,
  },
  {
    id: "nereon",
    name: "Nereon",
    boss: "The Deepcaller",
    lore: "Nereon is a basin of perpetual twilight where sound carries for leagues. The Deepcaller sings through the dark, a song that turns sonar to static and crews to mutineers. Those who hear it too long forget which way is up.",
    art: oceanaImg,
    minLevel: 16,
    biolumenCost: 4,
    rates: { uncommon: 86, rare: 8, epic: 4, legendary: 2 },
    cratePct: 35,
    potionPct: 65,
  },
  {
    id: "thalassa",
    name: "Thalassa",
    boss: "The Maelstrom",
    lore: "An eternal whirlpool grinds at the floor of Thalassa, dragging ships and shoals into its throat. The Maelstrom is less a beast than a hunger given current — a spiral of teeth and pressure that no engine has outrun twice.",
    art: oceanaImg,
    minLevel: 20,
    biolumenCost: 5,
    rates: { uncommon: 83, rare: 9.5, epic: 5, legendary: 2.5 },
    cratePct: 38,
    potionPct: 62,
  },
  {
    id: "frostheim",
    name: "Frostheim",
    boss: "The Rimewyrm",
    lore: "Endless ice shelves cap the black water of Frostheim. The Rimewyrm burrows beneath the floes, drawn to the heat of any living thing foolish enough to dive here. Its breath is a freezing tide that stops engines mid-pulse.",
    art: frostheimImg,
    minLevel: 24,
    biolumenCost: 5,
    rates: { uncommon: 80, rare: 12, epic: 6, legendary: 2 },
    cratePct: 41.2,
    potionPct: 58.8,
  },
  {
    id: "abyssos",
    name: "Abyssos",
    boss: "The Voidmaw",
    lore: "Past the last shelf of light lies Abyssos, where pressure folds steel like paper. The Voidmaw hangs in the blackness, lit only by its own lure — a single pale light that has guided ten thousand divers into a mouth without a bottom.",
    art: marethImg,
    minLevel: 28,
    biolumenCost: 6,
    rates: { uncommon: 78, rare: 13, epic: 6.5, legendary: 2.5 },
    cratePct: 44,
    potionPct: 56,
  },
  {
    id: "pyraxis",
    name: "Pyraxis",
    boss: "The Magmavore",
    lore: "Hydrothermal vents carve Pyraxis into a labyrinth of glowing scars where the water boils black. The Magmavore swims them, a serpent of molten basalt and old hunger. Crews here trade in luck, not skill.",
    art: pyraxisImg,
    minLevel: 34,
    biolumenCost: 8,
    rates: { uncommon: 72, rare: 16, epic: 9, legendary: 3 },
    cratePct: 49.5,
    potionPct: 50.5,
  },
  {
    id: "sirenel",
    name: "Sirenel",
    boss: "The Siren Queen",
    lore: "Sirenel was a sunken city of the old civilization, its towers still humming with drowned machinery. The Siren Queen rules its flooded halls, weaving the wrecks into a court and the lost into a choir that calls more divers home.",
    art: oceanaImg,
    minLevel: 40,
    biolumenCost: 9,
    rates: { uncommon: 70, rare: 17, epic: 9.5, legendary: 3.5 },
    cratePct: 52,
    potionPct: 48,
  },
  {
    id: "glaucus",
    name: "Glaucus",
    boss: "The Bonecrawler",
    lore: "A graveyard of leviathans, Glaucus is a plain of pale ribs taller than ships. The Bonecrawler nests among them, stitched from a thousand dead predators, every limb a different extinct hunger remembering how to kill.",
    art: crystallisImg,
    minLevel: 46,
    biolumenCost: 10,
    rates: { uncommon: 68, rare: 18, epic: 10.5, legendary: 3.5 },
    cratePct: 54,
    potionPct: 46,
  },
  {
    id: "arborealis",
    name: "Arborealis",
    boss: "The Verdant King",
    lore: "A kelp forest stretches for hundreds of kilometers — every frond a soft green lantern. Somewhere in the murk coils the Verdant King, a creature half plant, half nightmare, that has woven the bones of past explorers into a crown.",
    art: arborealisImg,
    minLevel: 52,
    biolumenCost: 12,
    rates: { uncommon: 64, rare: 20, epic: 12, legendary: 4 },
    cratePct: 57.8,
    potionPct: 42.2,
  },
  {
    id: "vornak",
    name: "Vornak",
    boss: "The Hollow Tide",
    lore: "Vornak is a dead zone where nothing should live, and something does. The Hollow Tide moves through it like a wound in the water — a pale, breathing current that strips flesh, code, and memory from anything it folds over.",
    art: frostheimImg,
    minLevel: 58,
    biolumenCost: 14,
    rates: { uncommon: 62, rare: 21, epic: 12.5, legendary: 4.5 },
    cratePct: 60,
    potionPct: 40,
  },
  {
    id: "murkdeep",
    name: "Murkdeep",
    boss: "The Gloomfin",
    lore: "Silt hangs so thick in Murkdeep that lamps die within arm's reach. The Gloomfin hunts by tremor alone, a flat black slab of muscle that has never once been seen — only felt, in the instant before the dark closes.",
    art: marethImg,
    minLevel: 64,
    biolumenCost: 16,
    rates: { uncommon: 60, rare: 22, epic: 13, legendary: 5 },
    cratePct: 62,
    potionPct: 38,
  },
  {
    id: "pelagia",
    name: "Pelagia",
    boss: "The Stormbringer",
    lore: "The open deep of Pelagia churns with permanent storm, lightning crawling along the thermocline. The Stormbringer rides those charges, a colossus of charged tentacles that grounds itself through whatever conductive thing it can find — usually a diver.",
    art: oceanaImg,
    minLevel: 70,
    biolumenCost: 18,
    rates: { uncommon: 58, rare: 23, epic: 14, legendary: 5 },
    cratePct: 64,
    potionPct: 36,
  },
  {
    id: "erebos",
    name: "Erebos",
    boss: "The Black Current",
    lore: "Erebos is the trench beneath the trenches, where the water itself seems to think. The Black Current is its will made flesh — a slow, deliberate dark that has waited longer than the surface world has had a name.",
    art: marethImg,
    minLevel: 78,
    biolumenCost: 21,
    rates: { uncommon: 56, rare: 24, epic: 14.5, legendary: 5.5 },
    cratePct: 66,
    potionPct: 34,
  },
  {
    id: "tartaros",
    name: "Tartaros",
    boss: "The Trenchlord",
    lore: "Tartaros is the deepest charted scar in the world's crust, a vent of red light and grinding stone. The Trenchlord chained itself to the bottom an age ago, and the seabed has grown over its crown — only its eyes still burn, patient and immense.",
    art: pyraxisImg,
    minLevel: 86,
    biolumenCost: 24,
    rates: { uncommon: 54, rare: 25, epic: 15.5, legendary: 5.5 },
    cratePct: 68,
    potionPct: 32,
  },
  {
    id: "vantablue",
    name: "Vantablue",
    boss: "The Eternal Dark",
    lore: "No light has ever reached Vantablue, and none ever will. The Eternal Dark is not a creature so much as the absence where one should be — the final trench, where the abyss stops being a place and starts being an appetite.",
    art: crystallisImg,
    minLevel: 95,
    biolumenCost: 28,
    rates: { uncommon: 52, rare: 26, epic: 16, legendary: 6 },
    cratePct: 70,
    potionPct: 30,
  },
];

function AbyssPage() {
  const [idx, setIdx] = useState(0);
  const [infoOpen, setInfoOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const view = useDiver();
  const actions = useDiverActions();
  const trench = PLANETS[idx];
  const total = PLANETS.length;

  const go = (dir: 1 | -1) => {
    setIdx((i) => (i + dir + total) % total);
  };

  return (
    <GameShell hideSidebar>
      <div
        className="relative -mx-3 -mb-6 -mt-3 min-h-[calc(100vh-3.75rem)] overflow-hidden sm:-mx-4 lg:-mx-6"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(5,10,18,0.45) 0%, rgba(5,10,18,0.15) 30%, rgba(5,10,18,0.55) 70%, rgba(5,10,18,0.95) 100%), url(${trench.art})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          transition: "background-image 400ms ease",
        }}
      >
        {/* Top utility row */}
        <div className="flex items-center justify-between gap-3 px-4 pt-4 lg:px-8">
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded border border-border/60 bg-black/40 px-2 py-1 font-semibold text-foreground backdrop-blur">
              {view.raw.username} · Lv {view.raw.level} · {view.raw.biolumen.toLocaleString()} MANA
            </span>
            <button
              type="button"
              onClick={() => toast.info("Earn MANA from raids and quests, or salvage items into shards.")}
              className="rounded border border-coral/60 bg-coral/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-coral transition hover:bg-coral/20"
            >
              Get Mana
            </button>
          </div>

          {/* Slide indicators */}
          <div className="hidden flex-1 items-center justify-center gap-1.5 md:flex">
            {PLANETS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setIdx(i)}
                aria-label={`Go to ${p.name}`}
                className={`h-1 rounded-full transition-all ${
                  i === idx ? "w-8 bg-glow" : "w-3 bg-foreground/30 hover:bg-foreground/50"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-black/40 px-3 py-1.5 text-xs font-semibold text-foreground backdrop-blur transition hover:border-glow/50 hover:text-glow"
          >
            Info
            <span className="inline-grid h-4 w-4 place-items-center rounded-full border border-current text-[10px]">i</span>
          </button>
        </div>

        {/* Side arrows */}
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label="Previous trench"
          className="absolute left-3 top-1/2 z-10 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-border/60 bg-black/40 text-2xl text-foreground backdrop-blur transition hover:border-glow/60 hover:text-glow lg:left-6"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label="Next trench"
          className="absolute right-3 top-1/2 z-10 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-border/60 bg-black/40 text-2xl text-foreground backdrop-blur transition hover:border-glow/60 hover:text-glow lg:right-6"
        >
          ›
        </button>

        {/* Bottom-left info panel */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 px-4 pb-4 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:pb-8">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-muted-foreground">
              Realm
            </p>
            <h1 className="font-display text-5xl font-bold leading-none text-foreground drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] sm:text-6xl">
              {trench.name}
            </h1>

            <div className="mt-4 flex gap-3">
              <div
                className="hidden h-20 w-20 shrink-0 rounded border border-border/60 bg-cover bg-center sm:block"
                style={{ backgroundImage: `url(${trench.art})` }}
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-glow">{trench.boss}</p>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-pearl/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-[13px]">
                  {trench.lore}
                </p>
              </div>
            </div>

            {/* Stat pills */}
            <div className="mt-4 flex flex-wrap gap-1.5 text-[10px] font-bold uppercase tracking-wider">
              <Pill tone="amber">★ Lv {trench.minLevel}+</Pill>
              <Pill tone="coral">▲ {trench.biolumenCost} MANA</Pill>
              <Pill tone="emerald">Uncommon {trench.rates.uncommon}%</Pill>
              <Pill tone="sky">Rare {trench.rates.rare}%</Pill>
              <Pill tone="violet">Epic {trench.rates.epic}%</Pill>
              <Pill tone="amber">Legendary {trench.rates.legendary}%</Pill>
              <Pill tone="slate">⬛ {trench.cratePct}%</Pill>
              <Pill tone="slate">⚗ {trench.potionPct}%</Pill>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                const r = actions.hunt({
                  id: trench.id,
                  name: trench.name,
                  minLevel: trench.minLevel,
                  biolumenCost: trench.biolumenCost,
                  index: idx,
                });
                if (r.ok) toast.success(r.message);
                else toast.error(r.message);
              }}
              className="inline-flex items-center gap-2 rounded-md border border-glow/60 bg-glow/10 px-6 py-3 text-sm font-bold uppercase tracking-wider text-glow shadow-[0_0_40px_-10px_var(--glow)] backdrop-blur transition hover:bg-glow/20"
            >
              Scan Realm <span aria-hidden>🚀</span>
            </button>
          </div>
        </div>
      </div>

      {/* Boss Fight Info modal */}
      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto border-border/60 bg-card/95 backdrop-blur">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-glow">
              Boss Fight Info
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 text-sm text-muted-foreground">
            <div>
              <p>Boss Fight requires players to travel to a new trench. This means:</p>
              <ul className="ml-4 mt-1 list-disc space-y-1">
                <li>
                  equip a <Code>SHIP</Code> item
                </li>
                <li>
                  burn <Code>MANA</Code> tokens
                </li>
              </ul>
            </div>
            <p>
              Players receive <Code>+100 XP</Code> for every Boss Fight.
            </p>
            <p>
              There is a random chance to get a chest or a potion from the fight.
              The higher the player <Code>LUCK</Code> the higher the chance to
              get the reward: <Code>Math.random() * 100.0 &lt; LUCK</Code>
            </p>
            <p>
              If a chest is dropped it is guaranteed to be "uncommon" or better.
              The chances to get a specific rarity depends on the trench.
            </p>

            {/* Tabs */}
            <div className="flex flex-wrap gap-x-4 gap-y-1 border-y border-border/40 py-2">
              {PLANETS.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveTab(i)}
                  className={`text-xs font-semibold transition ${
                    activeTab === i
                      ? "border-b-2 border-glow text-glow"
                      : "text-foreground/70 hover:text-glow"
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <table className="w-full border-collapse text-left text-xs">
              <tbody className="[&_td]:border-b [&_td]:border-border/40 [&_td]:px-3 [&_td]:py-2">
                <tr>
                  <td className="font-semibold text-foreground">Chest/Potion Chance</td>
                  <td className="text-right">
                    Chest: <span className="text-glow">{PLANETS[activeTab].cratePct}%</span>, Potions:{" "}
                    <span className="text-glow">{PLANETS[activeTab].potionPct}%</span>
                  </td>
                </tr>
                <tr>
                  <td className="font-semibold text-foreground">Chest Rarity</td>
                  <td className="text-right font-semibold text-foreground">Drop Rate</td>
                </tr>
                <tr><td>Uncommon</td><td className="text-right">{PLANETS[activeTab].rates.uncommon}%</td></tr>
                <tr><td>Rare</td><td className="text-right">{PLANETS[activeTab].rates.rare}%</td></tr>
                <tr><td>Epic</td><td className="text-right">{PLANETS[activeTab].rates.epic}%</td></tr>
                <tr><td>Legendary</td><td className="text-right">{PLANETS[activeTab].rates.legendary}%</td></tr>
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </GameShell>
  );
}

function Pill({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "emerald" | "sky" | "violet" | "amber" | "coral" | "slate";
}) {
  const tones: Record<string, string> = {
    emerald: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    sky: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    violet: "border-violet-500/40 bg-violet-500/15 text-violet-300",
    amber: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    coral: "border-coral/50 bg-coral/15 text-coral",
    slate: "border-border/60 bg-black/40 text-foreground/80",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-2 py-1 backdrop-blur ${tones[tone]}`}>
      {children}
    </span>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-abyss-deep/60 px-1 py-0.5 font-mono text-[11px] text-coral">
      {children}
    </code>
  );
}

export const Route = createFileRoute("/game/abyss")({
  head: () => ({
    meta: [
      { title: "Realms — Aetheria" },
      {
        name: "description",
        content:
          "Travel between the five realms and fight world heralds for relics and reagents. Burn MANA, equip a mount, hunt legendaries.",
      },

    ],
  }),
  component: AbyssPage,
});
