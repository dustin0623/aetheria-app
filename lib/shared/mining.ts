/**
 * Mining math for Mareth — rebalanced from TerraCore.
 * Husbandry level 1 yields exactly 8 PEARL/day.
 * Decay kicks in after 1 day of inactivity, -10%/week, floor 25%.
 *
 * Field names match TerraCore (engineering, last_upgrade_time, scrap, cooldown,
 * hiveEngineStake) so ported formulas stay unchanged. Only UI labels are themed.
 */

const ENG_SOFTCAP = 333;
const ENG_SOFTCAP_RATE = 0.5;

export function computeDecayMultiplier(lastUpgradeTime?: number | null): number {
  if (lastUpgradeTime == null) return 1.0;
  const daysSince = Math.max(0, (Date.now() - lastUpgradeTime) / 86_400_000);
  if (daysSince <= 1) return 1.0;
  const weeks = Math.floor((daysSince - 1) / 7);
  return Math.max(Math.pow(0.9, weeks), 0.25);
}

export function computeMineRate(
  husbandryLevel: number,
  lastUpgradeTime?: number | null,
): number {
  const effective =
    husbandryLevel > ENG_SOFTCAP
      ? ENG_SOFTCAP + (husbandryLevel - ENG_SOFTCAP) * ENG_SOFTCAP_RATE
      : husbandryLevel;
  const nextUpgradeCost = Math.pow(effective + 1, 2);
  const timeToNextUpgrade = 12 * 60 * 60; // 12h seconds
  const baseRate = nextUpgradeCost / timeToNextUpgrade; // PEARL / sec
  return baseRate * computeDecayMultiplier(lastUpgradeTime);
}

export interface MiningPlayerView {
  stats?: { engineering?: number };
  last_upgrade_time?: number | null;
  scrap?: number;
  cooldown?: number;
  hiveEngineStake?: number;
}

export function computeCurrentPearl(user: MiningPlayerView): number {
  const mineRate = computeMineRate(
    user.stats?.engineering ?? 0,
    user.last_upgrade_time,
  );
  const stashsize = (user.hiveEngineStake ?? 0) + 1;
  const secondsElapsed = Math.max(
    (Date.now() - (user.cooldown ?? Date.now())) / 1000,
    0,
  );
  const accumulated = (user.scrap ?? 0) + mineRate * secondsElapsed;
  return Math.min(accumulated, stashsize);
}
