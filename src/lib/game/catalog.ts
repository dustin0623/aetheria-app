/**
 * Shared, non-player game catalog data (NPC raid targets, leaderboard rivals).
 * Centralized here so pages stop holding their own mock arrays.
 */
import type { RaidTargetInput } from "./store";

export const RAID_TARGETS: RaidTargetInput[] = [
  { name: "thehockeyfan-at", damage: 1050, defense: 1050, dodge: 12.209, vault: 772.119 },
  { name: "obiwon1972", damage: 908, defense: 1041, dodge: 14.37, vault: 691.565 },
  { name: "khangthecat", damage: 930, defense: 980, dodge: 13.169, vault: 678.194 },
  { name: "cartoon-head", damage: 1190, defense: 1000, dodge: 10.109, vault: 647.59 },
  { name: "xbladex", damage: 1005, defense: 1056, dodge: 12.685, vault: 619.594 },
  { name: "arasaka", damage: 781, defense: 1064, dodge: 10.545, vault: 602.229 },
  { name: "mickvir", damage: 1026, defense: 1020, dodge: 10.265, vault: 561.682 },
  { name: "dewabrata", damage: 1280, defense: 990, dodge: 12.209, vault: 558.985 },
  { name: "olf-summoner", damage: 801, defense: 810, dodge: 10.461, vault: 524.687 },
  { name: "xylliana", damage: 790, defense: 790, dodge: 12.115, vault: 521.383 },
];

export interface LeaderRival {
  name: string;
  power: number;
  husbandry: number;
  tideStrength: number;
  vault: number;
  raids: number;
}

export const LEADER_RIVALS: LeaderRival[] = [
  { name: "thehockeyfan-at", power: 1_540_220, husbandry: 312, tideStrength: 4120, vault: 41_900, raids: 388 },
  { name: "dewabrata", power: 1_410_905, husbandry: 290, tideStrength: 3980, vault: 38_400, raids: 351 },
  { name: "xbladex", power: 1_322_540, husbandry: 271, tideStrength: 3710, vault: 36_100, raids: 322 },
  { name: "arasaka", power: 1_205_118, husbandry: 255, tideStrength: 3460, vault: 31_800, raids: 297 },
  { name: "cartoon-head", power: 1_120_660, husbandry: 240, tideStrength: 3220, vault: 28_900, raids: 268 },
  { name: "obiwon1972", power: 1_010_445, husbandry: 224, tideStrength: 2980, vault: 25_400, raids: 241 },
  { name: "khangthecat", power: 940_330, husbandry: 209, tideStrength: 2760, vault: 22_700, raids: 219 },
  { name: "mickvir", power: 868_915, husbandry: 196, tideStrength: 2540, vault: 19_900, raids: 196 },
  { name: "olf-summoner", power: 781_220, husbandry: 181, tideStrength: 2310, vault: 17_500, raids: 174 },
  { name: "xylliana", power: 712_540, husbandry: 168, tideStrength: 2090, vault: 15_200, raids: 152 },
];