/**
 * Phase 8 — Mareth base item templates.
 *
 * Mirrors TerraCore's `services/nft/data/<type>/*.json` shape but expressed
 * in TypeScript so the Worker bundle can load them without filesystem
 * access. IDs match the spec ranges:
 *
 *   avatar  0–43     (Diver)
 *   armor   1000–1012 (Coral Armor)
 *   weapon  2000–2019 (Trident)
 *   special 3000–3014 (Totem)
 *   ship    4000–4016 (Submersible)
 *
 * Each entry seeds the `item-templates` collection. Image URLs use the
 * `ipfs://` scheme so the on-chain Metaplex JSON can resolve to the same
 * art the off-chain UI shows.
 */
import type { ItemType } from "../crates/logic";

export interface TemplateSeed {
  id: number;
  name: string;
  type: ItemType;
  edition: string;
  max_supply: number;
  description: string;
  image: string;
}

function range(start: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => start + i);
}

function avatar(id: number): TemplateSeed {
  return {
    id,
    type: "avatar",
    name: `Diver ${String(id).padStart(2, "0")}`,
    edition: "Genesis",
    max_supply: 1000,
    description:
      "A licensed Mareth diver. Worn against the cold of the deep; bound by oath to the Pearl Throne.",
    image: `ipfs://mareth/avatar/${id}.png`,
  };
}

function armor(id: number): TemplateSeed {
  const names = [
    "Abyss Shell",
    "Reefplate",
    "Coral Bulwark",
    "Tideforged Vest",
    "Leviathan Carapace",
    "Drowned Mantle",
    "Pearlward",
    "Nautilus Guard",
    "Glasscoral Aegis",
    "Voidshelf Cuirass",
    "Sunken Crown Mail",
    "Mariana Hauberk",
    "Trench Lord's Plate",
  ];
  const i = id - 1000;
  return {
    id,
    type: "armor",
    name: names[i] ?? `Coral Armor ${i}`,
    edition: "Genesis",
    max_supply: 10000,
    description:
      "Plated against the crushing pressure of the trenches. Defense scales with rarity rolls.",
    image: `ipfs://mareth/armor/${id}.png`,
  };
}

function weapon(id: number): TemplateSeed {
  const names = [
    "Bone Trident",
    "Coral Lance",
    "Tideblade",
    "Stormfork",
    "Pearl Spear",
    "Abyss Trident",
    "Reaver's Pike",
    "Drowned King's Fork",
    "Maelstrom Glaive",
    "Whaler's Harpoon",
    "Voidpoint",
    "Cradle Fang",
    "Sunspire Halberd",
    "Leviathan Cleaver",
    "Tide Lord's Trident",
    "Reefbreaker",
    "Glassfang",
    "Nightcurrent",
    "Salt-Iron Spear",
    "Heartpiercer of Mareth",
  ];
  const i = id - 2000;
  return {
    id,
    type: "weapon",
    name: names[i] ?? `Trident ${i}`,
    edition: "Genesis",
    max_supply: 10000,
    description:
      "Forged for war beneath the waves. Damage scales with rarity rolls.",
    image: `ipfs://mareth/weapon/${id}.png`,
  };
}

function special(id: number): TemplateSeed {
  const i = id - 3000;
  return {
    id,
    type: "special",
    name: `Totem of the Deep ${i}`,
    edition: "Genesis",
    max_supply: 5000,
    description:
      "A reef-carved totem humming with abyssal favor. Boosts a single attribute at random.",
    image: `ipfs://mareth/special/${id}.png`,
  };
}

function ship(id: number): TemplateSeed {
  const i = id - 4000;
  return {
    id,
    type: "ship",
    name: `Submersible ${String(i).padStart(2, "0")}`,
    edition: "Genesis",
    max_supply: 5000,
    description:
      "A bonded warship of the Pearl Throne. Carries divers further into the trench than any breath can.",
    image: `ipfs://mareth/ship/${id}.png`,
  };
}

export const ITEM_TEMPLATES: TemplateSeed[] = [
  ...range(0, 44).map(avatar),
  ...range(1000, 13).map(armor),
  ...range(2000, 20).map(weapon),
  ...range(3000, 15).map(special),
  ...range(4000, 17).map(ship),
];
