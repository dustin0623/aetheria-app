export interface PlayerStats {
  damage: number;
  defense: number;
  engineering: number;
  dodge: number;
  crit: number;
  luck: number;
}

export interface PlayerConsumables {
  protection: number;
  protection_times: number[];
  focus: number;
}

export interface PlayerBossData {
  name: string;
  level: number;
  lastBattle: number;
}

export interface PlayerDoc {
  wallet: string;
  username: string;
  usernameLower: string;
  accessRevoked: boolean;
  biolumen: number;
  favor: number;
  scrap: number;
  health: number;
  damage: number;
  defense: number;
  engineering: number;
  cooldown: number;
  minerate: number;
  attacks: number;
  lastregen: number;
  claims: number;
  lastclaim: number;
  registrationTime: number;
  lastBattle: number;
  last_upgrade_time: number;
  stats: PlayerStats;
  consumables: PlayerConsumables;
  hiveEngineStake: number;
  items: Record<string, ItemSlotRef | null>;
  boss_data: PlayerBossData[];
  level: number;
  experience: number;
  version: number;
}

export interface ItemSlotRef {
  id: string;
  name: string;
  rarity: string;
  tier: number;
}

export type PublicPlayerProfile = Pick<
  PlayerDoc,
  | "wallet"
  | "username"
  | "scrap"
  | "biolumen"
  | "favor"
  | "level"
  | "experience"
  | "stats"
  | "items"
  | "boss_data"
  | "hiveEngineStake"
  | "accessRevoked"
>;
