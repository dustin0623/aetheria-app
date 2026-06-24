/**
 * Phase 9 — Default quest template pool.
 *
 * Five Mareth-themed missions per (questType × tier) — 125 templates
 * total — so the daily board always has options to roll from even before
 * a content authoring pass. Idempotently upserted on first start-quest
 * call (or via the worker bootstrap) so the catalog can be extended over
 * time without a migration.
 */
import { connectDatabase } from "../../config/database";
import type { QuestType } from "./loot";
import { QuestTemplateModel } from "./models.server";
import { QUEST_TYPES, TIERS } from "./board.server";

const FLAVOR: Record<QuestType, string[]> = {
  combat: [
    "Strike the Tideborn Raiders",
    "Cull the Reefspawn",
    "Hunt the Pearl Pirates",
    "Storm the Sunken Bastion",
    "Drown the Salt Banner",
  ],
  salvage: [
    "Salvage the Wreck of the Drowned Crown",
    "Recover the Coral Vault",
    "Strip the Abyssal Hulk",
    "Excavate the Pearlbed",
    "Plunder the Glass Reef",
  ],
  stealth: [
    "Shadow the Whaler Convoy",
    "Slip Past the Tide Watch",
    "Steal the Tideglass Ledger",
    "Mark the Throne Spies",
    "Ghost the Mariana Patrol",
  ],
  fortune: [
    "Gamble at the Salt Court",
    "Read the Pearl Oracle",
    "Bargain with the Reef Witches",
    "Court the Drowned Saints",
    "Wager the Black Current",
  ],
  defense: [
    "Hold the Coral Wall",
    "Anchor the Reef Beacon",
    "Shelter the Refugee Pods",
    "Guard the Tide Lord's Caravan",
    "Brace the Sunken Spire",
  ],
};

const TIER_TITLES = ["Whispers of", "Songs of", "Trials of", "Wrath of", "Reign of"];

export async function seedQuestTemplates(): Promise<{ upserted: number }> {
  await connectDatabase();
  const ops: {
    updateOne: {
      filter: { name: string };
      update: { $set: Record<string, unknown>; $setOnInsert: { name: string } };
      upsert: true;
    };
  }[] = [];

  for (const quest_type of QUEST_TYPES) {
    for (const tier of TIERS) {
      for (let i = 0; i < FLAVOR[quest_type].length; i++) {
        const flavor = FLAVOR[quest_type][i];
        const name = `${TIER_TITLES[tier - 1]} ${flavor} (T${tier})`;
        ops.push({
          updateOne: {
            filter: { name },
            update: {
              $set: {
                quest_type,
                tier,
                description: flavor,
                image_url: `ipfs://mareth/quests/${quest_type}/${tier}/${i}.jpg`,
                flavor,
              },
              $setOnInsert: { name },
            },
            upsert: true,
          },
        });
      }
    }
  }

  const res = await QuestTemplateModel.bulkWrite(ops, { ordered: false });
  return {
    upserted:
      (res.upsertedCount ?? 0) +
      (res.modifiedCount ?? 0) +
      (res.matchedCount ?? 0),
  };
}
