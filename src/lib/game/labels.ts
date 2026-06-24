// Aetheria — themed string registry. Frontend-only re-skin layer.
// DB field names never change; this maps them to fantasy copy for v2 pages.

export const LABELS = {
  currency: "Crown",
  currencyTicker: "$CROWN",
  currencyAccrued: "Tithe Coffer",
  manaCurrency: "Mana Essence",
  stakeCurrency: "Treasury Bond",
  fragmentsCurrency: "Crown Fragments",

  stats: {
    damage: "Damage",
    defense: "Defense",
    crit: "Crit",
    dodge: "Dodge",
    luck: "Luck",
    favor: "Favor",
    engineering: "Engineering",
    attacks: "Attacks",
    focus: "Focus",
    protection: "Protection",
  },

  claim: "Collect Tithes",
  raid: "Raise a war-party",
  hunt: "Delve the Realm",
  forge: "Reforge at the Anvil",
  salvage: "Melt down for Crown Fragments",
  upgrade: "Petition the King",

  pages: {
    dashboard: "Your Keep",
    battles: "War Room",
    abyss: "Realms",
    quests: "Guild Hall",
    market: "Bazaar",
    inventory: "Armory",
    leaderboard: "Leaderboard",
    logs: "Chronicle",
  },

  slots: {
    avatar: "Avatar",
    armor: "Armor",
    weapon: "Weapon",
    sigil: "Sigil",
    mount: "Mount",
  },
} as const;

/**
 * Display-label maps — the underlying DB field names (`SlotKey`, `BonusKey`)
 * keep their Mareth identifiers, but the UI renders Aetheria-themed copy.
 */
export const SLOT_DISPLAY = {
  Avatar: "Avatar",
  Trident: "Weapon",
  "Coral Armor": "Armor",
  Mount: "Mount",
  Totem: "Sigil",
} as const;

export const SLOT_SHORT = {
  Avatar: "AVA",
  Trident: "WPN",
  "Coral Armor": "ARM",
  Mount: "MNT",
  Totem: "SIG",
} as const;

export const BONUS_DISPLAY = {
  Current: "Dodge",
  Strength: "Attack",
  Shell: "Defense",
  Fortune: "Luck",
} as const;

/** Reverse map: themed Aetheria label → internal BonusKey. */
export const BONUS_KEY_FROM_DISPLAY: Record<string, "Current" | "Strength" | "Shell" | "Fortune"> = {
  Dodge: "Current",
  Grace: "Current",
  Current: "Current",
  Attack: "Strength",
  Might: "Strength",
  Strength: "Strength",
  Defense: "Shell",
  Ward: "Shell",
  Shell: "Shell",
  Luck: "Fortune",
  Fortune: "Fortune",
  Speed: "Strength",
};
