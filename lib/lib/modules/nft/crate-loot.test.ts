import { describe, it, expect } from "vitest";
import seedrandom from "seedrandom";
import {
  DEFAULT_LADDERS,
  pickItemType,
  pickTemplateId,
  rollItemAttributes,
  rollItemRarity,
  salvageValue,
} from "./crate-loot";

describe("rollItemRarity — common crate ladder", () => {
  it.each([
    [0, "common"],
    [90000, "common"],
    [90001, "uncommon"],
    [99000, "uncommon"],
    [99001, "rare"],
    [99750, "rare"],
    [99751, "epic"],
    [99950, "epic"],
    [99951, "legendary"],
    [99999, "legendary"],
  ])("roll=%i → %s", (roll, expected) => {
    expect(rollItemRarity("common", roll)).toBe(expected);
  });
});

describe("rollItemRarity — legendary crate is fixed", () => {
  it("always returns legendary", () => {
    for (const r of [0, 50000, 99999]) {
      expect(rollItemRarity("legendary", r)).toBe("legendary");
    }
  });
});

describe("rollItemAttributes — rarity_index", () => {
  it.each([
    ["common", 1],
    ["uncommon", 2],
    ["rare", 3],
    ["legendary", 6],
  ] as const)("%s → rarity_index=%i", (rarity, expected) => {
    const rng = seedrandom("x");
    const r = rollItemAttributes("avatar", rarity, rng);
    expect(r.rarity_index).toBe(expected);
  });

  it("epic resolves to 4 or 5", () => {
    const rng = seedrandom("epic-seed");
    const r = rollItemAttributes("avatar", "epic", rng);
    expect([4, 5]).toContain(r.rarity_index);
  });
});

describe("rollItemAttributes — slot anchors", () => {
  it("weapon always seeds damage in slot 0", () => {
    const r = rollItemAttributes("weapon", "uncommon", seedrandom("w"));
    expect(r.attributes.damage).toBeGreaterThan(0);
  });
  it("armor always seeds defense in slot 0", () => {
    const r = rollItemAttributes("armor", "uncommon", seedrandom("a"));
    expect(r.attributes.defense).toBeGreaterThan(0);
  });
});

describe("rollItemAttributes — values in bounds", () => {
  it("attributes fall within [0.1*idx, idx]; damage/defense * 10", () => {
    const rng = seedrandom("bounds");
    const r = rollItemAttributes("weapon", "legendary", rng);
    const idx = r.rarity_index;
    // damage anchor
    expect(r.attributes.damage).toBeGreaterThanOrEqual(0.1 * idx * 10);
    expect(r.attributes.damage).toBeLessThanOrEqual(idx * 10);
    // other present attrs
    for (const k of ["engineering", "dodge", "crit", "luck"] as const) {
      if (r.attributes[k] > 0) {
        expect(r.attributes[k]).toBeGreaterThanOrEqual(0.1 * idx);
        expect(r.attributes[k]).toBeLessThanOrEqual(idx);
      }
    }
  });
});

describe("salvageValue — verbatim formula", () => {
  it("matches d/2 + def/2 + eng*5 + dodge*5 + crit*5 + luck*10", () => {
    expect(
      salvageValue({
        damage: 10,
        defense: 20,
        engineering: 1,
        dodge: 2,
        crit: 3,
        luck: 4,
      }),
    ).toBe(10 / 2 + 20 / 2 + 1 * 5 + 2 * 5 + 3 * 5 + 4 * 10);
  });
});

describe("pickItemType / pickTemplateId", () => {
  it("picks one of the 5 slots", () => {
    const t = pickItemType(seedrandom("t"));
    expect(["avatar", "armor", "weapon", "special", "ship"]).toContain(t);
  });
  it.each([
    ["avatar", 0, 43],
    ["armor", 1000, 1012],
    ["weapon", 2000, 2019],
    ["special", 3000, 3014],
    ["ship", 4000, 4016],
  ] as const)("%s id falls in [%i, %i]", (type, lo, hi) => {
    for (let i = 0; i < 20; i += 1) {
      const id = pickTemplateId(type, seedrandom(`${type}-${i}`));
      expect(id).toBeGreaterThanOrEqual(lo);
      expect(id).toBeLessThanOrEqual(hi);
    }
  });
});

describe("ladder table is complete for every crate rarity", () => {
  it("every crate rarity has a ladder", () => {
    for (const r of [
      "common",
      "uncommon",
      "rare",
      "epic",
      "legendary",
    ] as const) {
      expect(DEFAULT_LADDERS[r].length).toBeGreaterThan(0);
    }
  });
});
