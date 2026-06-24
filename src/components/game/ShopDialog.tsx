/**
 * Shop dialog — chest vendor surfaced as a modal from the dashboard.
 */
import type { ReactNode } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PrimaryButton, fmt } from "@/components/game/GameShell";
import { useDiver, useDiverActions } from "@/lib/game/store";
import { imgSrc } from "@/lib/utils";
import chestCommon from "@/assets/chest-common.png";
import chestUncommon from "@/assets/chest-uncommon.png";
import chestRare from "@/assets/chest-rare.png";
import chestEpic from "@/assets/chest-epic.png";

type Rarity = "Common" | "Uncommon" | "Rare" | "Epic";

interface Chest {
  name: string;
  rarity: Rarity;
  description: string;
  costScrap: number;
  costUsd: number;
  image: string | { src: string };
}

// CROWN per USD ≈ 102,125 (anchored to original $5 = 510,624 CROWN)
const PEARL_PER_USD = 102_125;

const CRATES: Chest[] = [
  {
    name: "Common Chest",
    rarity: "Common",
    description:
      "A chest containing a common item. Every player can mint these — a steady source of equipment to get started.",
    costScrap: 2 * PEARL_PER_USD,
    costUsd: 2,
    image: chestCommon,
  },
  {
    name: "Uncommon Chest",
    rarity: "Uncommon",
    description:
      "Guaranteed uncommon-or-better item. 2× better item value per CROWN than common.",
    costScrap: 5 * PEARL_PER_USD,
    costUsd: 5,
    image: chestUncommon,
  },
  {
    name: "Rare Chest",
    rarity: "Rare",
    description:
      "Guaranteed rare-or-better item. 4× better item value per CROWN than common. Unlocks Tier 3 quests.",
    costScrap: 10 * PEARL_PER_USD,
    costUsd: 10,
    image: chestRare,
  },
  {
    name: "Epic Chest",
    rarity: "Epic",
    description:
      "Guaranteed epic-or-better item. 8× better item value per CROWN than common. Top-tier rolls.",
    costScrap: 25 * PEARL_PER_USD,
    costUsd: 25,
    image: chestEpic,
  },
];

const RARITY_BG: Record<Rarity, string> = {
  Common: "from-muted-foreground/20 to-muted-foreground/5 border-muted-foreground/30",
  Uncommon: "from-glow/25 to-glow/5 border-glow/40",
  Rare: "from-sky-400/25 to-sky-400/5 border-sky-400/40",
  Epic: "from-pearl/25 to-pearl/5 border-pearl/40",
};

const RARITY_PILL: Record<Rarity, string> = {
  Common: "bg-muted-foreground/20 text-muted-foreground",
  Uncommon: "bg-glow/20 text-glow",
  Rare: "bg-sky-400/20 text-sky-300",
  Epic: "bg-pearl/20 text-pearl",
};

export function ShopDialog({ trigger }: { trigger: ReactNode }) {
  const view = useDiver();
  const actions = useDiverActions();

  function purchase(c: Chest) {
    const r = actions.spendPearl(c.costScrap, `Opened a ${c.name}`);
    if (r.ok) toast.success(`${c.name} opened — item minted to your inventory!`);
    else toast.error(r.message);
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-4xl border-border/60 bg-abyss-deep/95 backdrop-blur">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3 pr-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-glow">
                ◆ Chest Vendor
              </p>
              <DialogTitle className="font-display text-2xl">Shop</DialogTitle>
            </div>
            <span className="rounded-md border border-pearl/40 bg-pearl/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-pearl">
              {fmt(view.raw.pearlBalance)} CROWN
            </span>
          </div>
        </DialogHeader>

        <p className="text-xs text-muted-foreground">
          Open chests to mint NFT items into your inventory. Higher-rarity chests guarantee a higher floor on the item rolled inside.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          {CRATES.map((c) => (
            <article
              key={c.name}
              className={`flex flex-col gap-3 rounded-lg border bg-gradient-to-br ${RARITY_BG[c.rarity]} p-4`}
            >
              <header className="flex items-start justify-between gap-2">
                <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-md border border-border/60 bg-abyss-deep/70">
                  <img
                    src={imgSrc(c.image) || "/placeholder.svg"}
                    alt={c.name}
                    loading="lazy"
                    width={1024}
                    height={1024}
                    className="h-full w-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
                  />
                </div>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${RARITY_PILL[c.rarity]}`}
                >
                  {c.rarity}
                </span>
              </header>

              <div>
                <h3 className="font-display text-base font-bold text-foreground">{c.name}</h3>
                <p className="mt-1 text-xs leading-snug text-muted-foreground">{c.description}</p>
              </div>

              <div className="rounded-md border border-border/50 bg-abyss-deep/60 p-3">
                <div className="flex items-baseline justify-between">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Cost</p>
                  <p className="font-display text-base font-bold tabular-nums text-glow">
                    {fmt(c.costScrap)} CROWN
                  </p>
                </div>
                <div className="mt-1 flex items-baseline justify-between text-[10px] text-muted-foreground">
                  <span>≈ USD</span>
                  <span className="tabular-nums">~${c.costUsd.toFixed(2)}</span>
                </div>
              </div>

              <div className="mt-auto">
                <PrimaryButton onClick={() => purchase(c)}>Purchase Chest</PrimaryButton>
              </div>
            </article>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
