import { describe, expect, it } from "vitest";

import {
  ITEM_ONLY_STATS,
  QUEST_TYPE_MAP,
  TIER_BASE_COST,
  TIER_LEVEL_REQ,
  getItemAttributeBonus,
  tierStatReq,
} from "./logic";

describe("quest logic — gating tables", () => {
  it("all five quest types map to canonical stat slots", () => {
    expect(QUEST_TYPE_MAP.combat.item).toBe("weapon");
    expect(QUEST_TYPE_MAP.fortune.primary).toBe("luck");
    expect(QUEST_TYPE_MAP.stealth.secondary).toBe("luck");
  });

  it("level + cost tables cover all five tiers", () => {
    for (const t of [1, 2, 3, 4, 5]) {
      expect(TIER_LEVEL_REQ[t]).toBeGreaterThan(0);
      expect(TIER_BASE_COST[t]).toBeGreaterThan(0);
    }
  });

  it("tierStatReq routes luck/dodge to the item-only ladder", () => {
    expect(tierStatReq(5, "luck")).toBe(40);
    expect(tierStatReq(5, "damage")).toBe(500);
    expect(ITEM_ONLY_STATS.has("luck")).toBe(true);
    expect(ITEM_ONLY_STATS.has("damage")).toBe(false);
  });
});

describe("quest logic — item attribute bonus", () => {
  it("sums luck across every slot for item-only stats", () => {
    const bonus = getItemAttributeBonus(
      {
        weapon: { attributes: { luck: 2 } },
        armor: { attributes: { luck: 3 } },
        avatar: { attributes: { luck: 5 } },
      },
      "fortune",
    );
    expect(bonus).toBe(10);
  });

  it("returns only the mapped slot for upgradeable stats", () => {
    const bonus = getItemAttributeBonus(
      {
        weapon: { attributes: { damage: 12 } },
        armor: { attributes: { damage: 99 } },
      },
      "combat",
    );
    expect(bonus).toBe(12);
  });

  it("returns 0 when nothing equipped", () => {
    expect(getItemAttributeBonus({}, "combat")).toBe(0);
    expect(getItemAttributeBonus(undefined, "combat")).toBe(0);
  });
});
