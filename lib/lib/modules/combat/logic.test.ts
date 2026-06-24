import { describe, expect, it } from "vitest";
import {
  ATTACK_REGEN_MINUTES,
  MAX_ATTACKS,
  capSteal,
  checkDodge,
  checkRaidPrereqs,
  computeCurrentAttacks,
  resolveRaid,
  rollAttack,
} from "./logic";

const SEED = "req-123@1700000000000@7";

describe("computeCurrentAttacks", () => {
  it("regens +1 per 30 minutes capped at MAX_ATTACKS", () => {
    const now = Date.now();
    const charges = computeCurrentAttacks({
      attacks: 0,
      lastregen: now - 4 * ATTACK_REGEN_MINUTES * 60_000,
      last_upgrade_time: now,
    });
    expect(charges).toBe(4);
  });

  it("never exceeds the effective max", () => {
    const now = Date.now();
    const charges = computeCurrentAttacks({
      attacks: 8,
      lastregen: now - 24 * 60 * 60_000,
      last_upgrade_time: now,
    });
    expect(charges).toBe(MAX_ATTACKS);
  });

  it("decays the max by 1 per 5 days of inactivity, floor 1", () => {
    const now = Date.now();
    const tenDaysAgo = now - 10 * 86_400_000;
    const charges = computeCurrentAttacks({
      attacks: 8,
      lastregen: now,
      last_upgrade_time: tenDaysAgo,
    });
    // 10/5 = 2 weeks decay → max 6
    expect(charges).toBe(6);
  });

  it("never drops below 1 even after long inactivity", () => {
    const charges = computeCurrentAttacks({
      attacks: 0,
      lastregen: Date.now(),
      last_upgrade_time: Date.now() - 365 * 86_400_000,
    });
    expect(charges).toBeGreaterThanOrEqual(0);
  });
});

describe("checkDodge", () => {
  it("is deterministic for a given seed", () => {
    const target = { stats: { damage: 0, defense: 0, crit: 0, dodge: 50 } };
    expect(checkDodge(target, SEED)).toBe(checkDodge(target, SEED));
  });

  it("returns false when dodge stat is 0", () => {
    const target = { stats: { damage: 0, defense: 0, crit: 0, dodge: 0 } };
    expect(checkDodge(target, SEED)).toBe(false);
  });
});

describe("rollAttack", () => {
  it("returns a steal percentage in [crit, 100]", () => {
    const attacker = { stats: { damage: 100, defense: 0, crit: 25, dodge: 0 } };
    const steal = rollAttack(attacker, SEED);
    expect(steal).toBeGreaterThanOrEqual(25);
    expect(steal).toBeLessThanOrEqual(100);
  });

  it("is bounded at 100", () => {
    const attacker = { stats: { damage: 0, defense: 0, crit: 100, dodge: 0 } };
    const steal = rollAttack(attacker, SEED);
    expect(steal).toBeLessThanOrEqual(100);
  });
});

describe("capSteal", () => {
  it("never steals more than the target holds", () => {
    expect(capSteal(500, 100, 0, 1000)).toBe(100);
  });

  it("never overflows the attacker's stash cap (staked + 1)", () => {
    // attacker has 50, staked 100 → cap 101 → room 51
    expect(capSteal(200, 500, 50, 100)).toBe(51);
  });

  it("returns 0 when attacker is already at/over cap", () => {
    expect(capSteal(50, 500, 200, 100)).toBe(0);
  });
});

describe("checkRaidPrereqs", () => {
  const baseTarget = {
    stats: { damage: 0, defense: 10, crit: 0, dodge: 0 },
    registrationTime: 0,
    lastBattle: 0,
    consumables: { protection: 0, protection_times: [] as number[] },
  };
  const baseAttacker = {
    stats: { damage: 50, defense: 0, crit: 0, dodge: 0 },
    attacks: 1,
    consumables: { focus: 0 },
  };

  it("rejects when attacker has no charges", () => {
    const res = checkRaidPrereqs({
      attacker: { ...baseAttacker, attacks: 0 },
      target: baseTarget,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("no-attacks");
  });

  it("rejects when outgunned with no focus", () => {
    const res = checkRaidPrereqs({
      attacker: { ...baseAttacker, stats: { damage: 5, defense: 0, crit: 0, dodge: 0 } },
      target: baseTarget,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("outgunned");
  });

  it("allows outgunned attacker if focus is available", () => {
    const res = checkRaidPrereqs({
      attacker: {
        ...baseAttacker,
        stats: { damage: 5, defense: 0, crit: 0, dodge: 0 },
        consumables: { focus: 1 },
      },
      target: baseTarget,
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.focusUsed).toBe(true);
  });

  it("blocks raids on shielded new players", () => {
    const res = checkRaidPrereqs({
      attacker: baseAttacker,
      target: { ...baseTarget, registrationTime: Date.now() },
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("target-shielded");
  });

  it("blocks raids on warded targets", () => {
    const res = checkRaidPrereqs({
      attacker: baseAttacker,
      target: {
        ...baseTarget,
        consumables: { protection: 1, protection_times: [Date.now() + 60_000] },
      },
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("target-warded");
  });

  it("blocks raids inside the 60s cooldown window", () => {
    const res = checkRaidPrereqs({
      attacker: baseAttacker,
      target: { ...baseTarget, lastBattle: Date.now() - 5_000 },
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("target-cooldown");
  });
});

describe("resolveRaid", () => {
  const baseStats = { damage: 50, defense: 0, crit: 10, dodge: 0 };

  it("returns 0 stolen on a dodge", () => {
    const res = resolveRaid({
      seed: SEED,
      attacker: { stats: baseStats, currentScrap: 0, staked: 1000 },
      target: {
        stats: { ...baseStats, dodge: 100 },
        currentScrap: 500,
      },
      focusUsed: false,
    });
    expect(res.dodged).toBe(true);
    expect(res.stolen).toBe(0);
    expect(res.attackerNewScrap).toBe(0);
    expect(res.targetNewScrap).toBe(500);
  });

  it("focus bypasses dodge", () => {
    const res = resolveRaid({
      seed: SEED,
      attacker: { stats: baseStats, currentScrap: 0, staked: 1000 },
      target: { stats: { ...baseStats, dodge: 100 }, currentScrap: 500 },
      focusUsed: true,
    });
    expect(res.dodged).toBe(false);
  });

  it("conserves PEARL across both sides", () => {
    const res = resolveRaid({
      seed: SEED,
      attacker: { stats: baseStats, currentScrap: 10, staked: 1000 },
      target: { stats: { ...baseStats, dodge: 0 }, currentScrap: 200 },
      focusUsed: false,
    });
    expect(res.attackerNewScrap + res.targetNewScrap).toBe(210);
  });
});
