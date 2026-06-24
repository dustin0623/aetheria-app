/**
 * Phase 9 — Daily quest board.
 *
 * Picks one template per (questType × tier) slot using a date-seeded
 * deterministic RNG so every player on every node sees the same 25-slot
 * rotation for a given UTC day. Stored as a single `quest-board` doc;
 * `ensureBoardForToday()` is idempotent and safe to call on every
 * `start-quest` event.
 */
import mongoose from "mongoose";
import seedrandom from "seedrandom";

import { connectDatabase } from "../../config/database";
import type { QuestType } from "./loot";
import { createBoard, findBoardByDate } from "../quest-board/repository.server";
import { findQuestTemplatesByTypeAndTier } from "../quest-templates/repository.server";

export const QUEST_TYPES: QuestType[] = [
  "combat",
  "salvage",
  "stealth",
  "fortune",
  "defense",
];
export const TIERS = [1, 2, 3, 4, 5];

export function todayUtcDate(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

export async function ensureBoardForToday(now = Date.now()): Promise<{
  date: string;
  slotCount: number;
  createdNew: boolean;
}> {
  await connectDatabase();
  const date = todayUtcDate(now);
  const existing = await findBoardByDate(date);
  if (existing) {
    return { date, slotCount: existing.slots.length, createdNew: false };
  }

  const seed = `mareth-quest-board@${date}`;
  const rng = seedrandom(seed);
  const slots: {
    quest_type: QuestType;
    tier: number;
    template_id: mongoose.Types.ObjectId;
  }[] = [];

  for (const quest_type of QUEST_TYPES) {
    for (const tier of TIERS) {
      const pool = await findQuestTemplatesByTypeAndTier(quest_type, tier);
      if (pool.length === 0) continue;
      const idx = Math.floor(rng() * pool.length);
      slots.push({
        quest_type,
        tier,
        template_id: pool[idx]._id as mongoose.Types.ObjectId,
      });
    }
  }

  try {
    await createBoard({ date, slots, seed });
  } catch (err: unknown) {
    // Concurrent insert race — fall through and read the winner.
    if ((err as { code?: number })?.code !== 11000) throw err;
  }
  const written = await findBoardByDate(date);
  return {
    date,
    slotCount: written?.slots.length ?? 0,
    createdNew: true,
  };
}
