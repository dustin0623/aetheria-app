/**
 * Phase 4 — Stat upgrade cost formulas (verbatim from TerraCore `upgrades.js`).
 * Pure logic, no DB. All numbers in PEARL (the in-game `players.scrap` field).
 */

export type UpgradeStat =
  | "husbandry" // engineering
  | "tide-strength" // damage
  | "shell-armor" // defense
  | "depth-blessing"; // favor (1:1)

export interface UpgradeQuote {
  cost: number;
  /** Increment applied to the underlying stat field. */
  increment: number;
  /** Mongo dotted field path that gets `$inc`'d. */
  statField:
    | "stats.engineering"
    | "stats.damage"
    | "stats.defense"
    | "favor";
}

/**
 * Compute upgrade cost + increment for a single upgrade step.
 * `current` is the present value of the stat; for depth-blessing the
 * caller supplies `qty` (treated as "current" here but meaning units).
 */
export function quoteUpgrade(
  stat: UpgradeStat,
  current: number,
  qty = 1,
): UpgradeQuote {
  switch (stat) {
    case "husbandry": {
      // cost = engineering²; +1 per upgrade
      const cost = Math.pow(current, 2);
      return { cost, increment: 1, statField: "stats.engineering" };
    }
    case "tide-strength": {
      // cost = (damage / 10)²; +10 per upgrade
      const cost = Math.pow(current / 10, 2);
      return { cost, increment: 10, statField: "stats.damage" };
    }
    case "shell-armor": {
      // cost = (defense / 10)²; +10 per upgrade
      const cost = Math.pow(current / 10, 2);
      return { cost, increment: 10, statField: "stats.defense" };
    }
    case "depth-blessing": {
      // 1 PEARL = 1 favor
      const units = Math.max(1, Math.floor(qty));
      return { cost: units, increment: units, statField: "favor" };
    }
  }
}
