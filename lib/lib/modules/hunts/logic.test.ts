import { describe, expect, it } from "vitest";
import {
  CONSUMABLE_TABLE,
  DUNGEON_CATALOG,
  DUNGEON_IDS,
  HUNT_XP_REWARD,
  TRENCH_COOLDOWN_MS,
  TRENCH_LEVEL_REQUIREMENT,
  checkHuntPrereqs,
  isTrench,
  resolveDungeon,
  resolveHunt,
} from "./logic";

const SEED = "req-hunt-001@1700000000000@42";

describe("isTrench", () => {
  it("accepts known trenches and rejects others", () => {
    expect(isTrench("Tidewreck")).toBe(true);
    expect(isTrench("Sunspire")).toBe(true);
    expect(isTrench("Atlantis")).toBe(false);
  });
});

describe("checkHuntPrereqs", () => {
  const now = 2_000_000_000_000;

  it("blocks below the per-trench level gate", () => {
    const res = checkHuntPrereqs({
      trench: "Cradle",
      player: { level: 10, biolumen: 99 },
      trenchLastBattle: 0,
      now,
    });
    expect(res).toEqual({
      ok: false,
      reason: "level-gate",
      detail: { required: TRENCH_LEVEL_REQUIREMENT.Cradle, have: 10 },
    });
  });

  it("blocks when biolumen below the trench cost", () => {
    const res = checkHuntPrereqs({
      trench: "Lumengrove",
      player: { level: 99, biolumen: 1 },
      trenchLastBattle: 0,
      now,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("insufficient-biolumen");
  });

  it("blocks inside the 4h trench cooldown window", () => {
    const res = checkHuntPrereqs({
      trench: "Tidewreck",
      player: { level: 99, biolumen: 99 },
      trenchLastBattle: now - 1_000,
      now,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe("trench-cooldown");
      expect(res.detail?.readyAt).toBe(now - 1_000 + TRENCH_COOLDOWN_MS);
    }
  });

  it("passes when level, biolumen, and cooldown all clear", () => {
    const res = checkHuntPrereqs({
      trench: "Tidewreck",
      player: { level: 1, biolumen: 1 },
      trenchLastBattle: now - TRENCH_COOLDOWN_MS - 1,
      now,
    });
    expect(res.ok).toBe(true);
  });
});

describe("resolveHunt", () => {
  it("is deterministic for the same seed/trench/luck", () => {
    const a = resolveHunt({ seed: SEED, trench: "Maelstrom", luck: 20 });
    const b = resolveHunt({ seed: SEED, trench: "Maelstrom", luck: 20 });
    expect(a).toEqual(b);
  });

  it("luck=0 always misses and returns shards", () => {
    for (let i = 0; i < 20; i += 1) {
      const r = resolveHunt({
        seed: `${SEED}-${i}`,
        trench: "Voidshelf",
        luck: 0,
      });
      expect(r.kind).toBe("miss");
      if (r.kind === "miss") {
        expect(r.shards).toBeGreaterThanOrEqual(0.1);
      }
    }
  });

  it("luck=100 always hits and returns a drop", () => {
    for (let i = 0; i < 20; i += 1) {
      const r = resolveHunt({
        seed: `${SEED}-h-${i}`,
        trench: "Sunspire",
        luck: 100,
      });
      expect(r.kind).toBe("hit");
      if (r.kind === "hit") {
        expect(["consumable", "crate"]).toContain(r.drop.kind);
        if (r.drop.kind === "consumable") {
          expect(CONSUMABLE_TABLE[r.drop.rarity]).toContain(r.drop.type);
        }
      }
    }
  });

  it("Tidewreck miss halves the shard luck modifier", () => {
    // Compare same RNG stream across two trenches at low luck — Tidewreck
    // must produce a smaller (or equal at the floor) shard amount.
    const tide = resolveHunt({ seed: SEED, trench: "Tidewreck", luck: 5 });
    const lume = resolveHunt({ seed: SEED, trench: "Lumengrove", luck: 5 });
    expect(tide.kind).toBe("miss");
    expect(lume.kind).toBe("miss");
    if (tide.kind === "miss" && lume.kind === "miss") {
      expect(tide.shards).toBeLessThanOrEqual(lume.shards);
    }
  });
});

describe("HUNT_XP_REWARD", () => {
  it("matches the implementation spec (100 XP per hunt)", () => {
    expect(HUNT_XP_REWARD).toBe(100);
  });
});

describe("Phase D — favor-gate prereq", () => {
  const now = 2_000_000_000_000;

  it("blocks when player favor is below the gate", () => {
    const res = checkHuntPrereqs({
      trench: "Voidshelf",
      player: { level: 99, biolumen: 99, favor: 10 },
      trenchLastBattle: 0,
      favorGate: 75,
      now,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe("favor-gate");
      expect(res.detail).toEqual({ required: 75, have: 10 });
    }
  });

  it("passes when favor meets the gate", () => {
    const res = checkHuntPrereqs({
      trench: "Tidewreck",
      player: { level: 99, biolumen: 99, favor: 250 },
      trenchLastBattle: 0,
      favorGate: 250,
      now,
    });
    expect(res.ok).toBe(true);
  });

  it("ignores the favor check when favorGate is 0 / undefined", () => {
    const res = checkHuntPrereqs({
      trench: "Tidewreck",
      player: { level: 99, biolumen: 99 },
      trenchLastBattle: 0,
      now,
    });
    expect(res.ok).toBe(true);
  });
});

describe("Phase D — DUNGEON_CATALOG (15 Aetheria dungeons)", () => {
  it("contains exactly 15 dungeons across 5 realms", () => {
    expect(DUNGEON_IDS).toHaveLength(15);
    const realms = new Set(Object.values(DUNGEON_CATALOG).map((d) => d.realmId));
    expect(realms.size).toBe(5);
  });

  it("every dungeon resolves to a valid trench + favor-gated hunt outcome", () => {
    for (const id of DUNGEON_IDS) {
      const d = resolveDungeon(id);
      expect(d, `dungeon ${id} missing`).toBeDefined();
      if (!d) continue;
      expect(isTrench(d.trench)).toBe(true);

      // Prereq passes for a maxed-out player.
      const prereq = checkHuntPrereqs({
        trench: d.trench,
        player: { level: 99, biolumen: 99, favor: 999 },
        trenchLastBattle: 0,
        favorGate: d.favorGate,
        now: 2_000_000_000_000,
      });
      expect(prereq.ok, `prereq for ${id}`).toBe(true);

      // Resolution produces a deterministic outcome.
      const outcome = resolveHunt({
        seed: `phaseD-${id}@1700000000000@1`,
        trench: d.trench,
        luck: 50,
      });
      expect(["hit", "miss"]).toContain(outcome.kind);
    }
  });

  it("Frontline dungeons (T4/T5) carry the highest favor gates", () => {
    expect(resolveDungeon("the-breach")?.favorGate).toBe(150);
    expect(resolveDungeon("wyrmscar-wastes")?.favorGate).toBe(150);
    expect(resolveDungeon("sundered-gate")?.favorGate).toBe(250);
  });

  it("unknown dungeonId resolves to undefined", () => {
    expect(resolveDungeon("not-a-real-dungeon")).toBeUndefined();
  });
});
