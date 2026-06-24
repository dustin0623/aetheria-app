// Aetheria — Realm catalog. 5 Realms × 3 dungeons.
// Tiers map onto the existing hunt resolver: T1→tier1, T2→tier2, T3→tier3,
// T4/T5 reuse tier3 with a `favorGate` shown in the UI (server enforcement
// lands in Phase D). DB and event names are untouched.

export type DungeonTier = "T1" | "T2" | "T3" | "T4" | "T5";
export type HuntTier = "tier1" | "tier2" | "tier3";

export interface Dungeon {
  id: string;
  name: string;
  tier: DungeonTier;
  huntTier: HuntTier;
  favorGate: number;
  theme: string;
}

export interface Realm {
  id: string;
  name: string;
  flavor: string;
  blurb: string;
  icon: "Leaf" | "Sparkle" | "Snowflake" | "Flame" | "Skull";
  dungeons: Dungeon[];
}

const tierToHunt = (t: DungeonTier): HuntTier =>
  t === "T1" ? "tier1" : t === "T2" ? "tier2" : "tier3";

const favorByTier: Record<DungeonTier, number> = {
  T1: 0,
  T2: 25,
  T3: 75,
  T4: 150,
  T5: 250,
};

const mk = (id: string, name: string, tier: DungeonTier, theme: string): Dungeon => ({
  id,
  name,
  tier,
  huntTier: tierToHunt(tier),
  favorGate: favorByTier[tier],
  theme,
});

export const REALMS: Realm[] = [
  {
    id: "sylvanmere",
    name: "Sylvanmere",
    flavor: "Elven Realm",
    blurb:
      "Ancient evergreen kingdom of the high elves. Moss-covered ruins, moonlit glades, songbird wardens.",
    icon: "Leaf",
    dungeons: [
      mk("whisperroot-hollow", "Whisperroot Hollow", "T1", "Corrupted dryads, awakened treants"),
      mk("moonweave-spire", "The Moonweave Spire", "T2", "Fallen elven mages, mirror-wraiths"),
      mk("thornwardens-vault", "Thornwarden's Vault", "T3", "Cursed elven prince, briar-bound knights"),
    ],
  },
  {
    id: "lumengarde",
    name: "Lumengarde",
    flavor: "Human Realm — Holy City",
    blurb:
      "The walled holy city and its surrounding cathedral grounds. Paladins, inquisitors, relic-vaults.",
    icon: "Sparkle",
    dungeons: [
      mk("sunken-chapel", "The Sunken Chapel", "T1", "Heretic cultists, restless martyrs"),
      mk("cathedral-of-bones", "Cathedral of Bones", "T2", "Fallen paladins, bone-choir liches"),
      mk("vault-saint-king", "Vault of the Saint-King", "T3", "Possessed relic-saint, divine constructs"),
    ],
  },
  {
    id: "frostmark",
    name: "Frostmark",
    flavor: "Frost Realm — Beastfolk",
    blurb:
      "Tundra and glacier-locked steppes. Home to bear-kin, wolf-clans, and frost-giants.",
    icon: "Snowflake",
    dungeons: [
      mk("howling-cairns", "The Howling Cairns", "T1", "Feral beast-kin, frost wolves"),
      mk("icehome-stronghold", "Icehome Stronghold", "T2", "Berserker chieftains, mammoth riders"),
      mk("frost-jarl-throne", "Throne of the Frost Jarl", "T3", "Frost-giant warlord, rime-bound shamans"),
    ],
  },
  {
    id: "emberforge",
    name: "Emberforge",
    flavor: "Fire Realm — Dwarves",
    blurb:
      "Volcanic mountain halls. Forge-cities, magma rivers, dwarven war-foundries gone rogue.",
    icon: "Flame",
    dungeons: [
      mk("soot-warrens", "The Soot Warrens", "T1", "Goblin smelters, fire-rats"),
      mk("anvilheart-foundry", "Anvilheart Foundry", "T2", "Runic golems, mad forge-priests"),
      mk("magma-crown", "The Magma Crown", "T3", "Dwarven warlord, lava elementals"),
    ],
  },
  {
    id: "frontline",
    name: "The Frontline",
    flavor: "Endgame — Dragons & Demons",
    blurb:
      "Where all four realms send their banners. A scorched no-man's land between worlds, the wound the other realms guard against.",
    icon: "Skull",
    dungeons: [
      mk("the-breach", "The Breach", "T4", "Demonic vanguard, hellhounds"),
      mk("wyrmscar-wastes", "Wyrmscar Wastes", "T4", "Drake broods, lesser dragons"),
      mk("sundered-gate", "The Sundered Gate", "T5", "Dragon-lord & demon-prince twin boss"),
    ],
  },
];

export const REALMS_BY_ID: Record<string, Realm> = Object.fromEntries(
  REALMS.map((r) => [r.id, r]),
);

export const DUNGEONS_BY_ID: Record<string, Dungeon & { realmId: string }> =
  Object.fromEntries(
    REALMS.flatMap((r) => r.dungeons.map((d) => [d.id, { ...d, realmId: r.id }])),
  );
