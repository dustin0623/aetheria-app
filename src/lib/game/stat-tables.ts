/**
 * Stat → percentage conversion tables.
 *
 * These reproduce the in-game "Stats" breakdown shown in the dashboard info
 * modals (Strike / Current / Fortune). Each table maps a raw stat value at a
 * given stage to the bonus percentage it grants. The anchor values are taken
 * verbatim from the live game tables:
 *
 *  - Strike  (crit)  — linear 0.025%/pt up to 100, then diminishing returns.
 *  - Current (dodge) — diminishing returns, ~9% at 1,000 up to ~17% at 5M.
 *  - Fortune (luck)  — diminishing returns, ~5% at 1,000 up to ~10% at 5M.
 *
 * Values between anchors are linearly interpolated; below the first anchor we
 * scale linearly from zero so the early stages (1, 2, 5 …) stay monotonic.
 */

export type StatTableKind = "strike" | "current" | "fortune";

/** Stage values displayed in every stat table. */
export const STAT_STAGES: readonly number[] = [
  1, 2, 5, 10, 25, 50, 100, 250, 500, 1_000, 2_000, 5_000, 10_000, 25_000,
  50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000,
];

/** Anchor points (value → percent) measured from the live game tables. */
const ANCHORS: Record<StatTableKind, ReadonlyArray<[number, number]>> = {
  strike: [
    [1, 0.025],
    [2, 0.05],
    [5, 0.125],
    [10, 0.25],
    [25, 0.625],
    [50, 1.25],
    [100, 2.5],
    [250, 5.625],
    [500, 7.438],
    [1_000, 8.125],
    [2_000, 8.516],
    [5_000, 9.688],
    [10_000, 10.103],
    [25_000, 10.469],
    [50_000, 11.079],
    [100_000, 12.009],
    [250_000, 12.124],
    [500_000, 12.315],
    [1_000_000, 12.696],
    [2_500_000, 13.84],
    [5_000_000, 14.027],
  ],
  current: [
    [1_000, 9.0],
    [2_000, 10.266],
    [5_000, 11.438],
    [10_000, 12.087],
    [25_000, 12.453],
    [50_000, 13.063],
    [100_000, 14.284],
    [250_000, 15.092],
    [500_000, 15.283],
    [1_000_000, 15.664],
    [2_500_000, 16.809],
    [5_000_000, 17.027],
  ],
  fortune: [
    [1_000, 5.078],
    [2_000, 5.469],
    [5_000, 6.641],
    [10_000, 7.1],
    [25_000, 7.466],
    [50_000, 8.002],
    [100_000, 8.041],
    [250_000, 8.155],
    [500_000, 8.346],
    [1_000_000, 8.727],
    [2_500_000, 9.872],
    [5_000_000, 10.028],
  ],
};

export const STAT_TABLE_LABEL: Record<StatTableKind, string> = {
  strike: "Crit",
  current: "Dodge",
  fortune: "Luck",
};

/** Convert a raw stat value to its bonus percentage for the given table. */
export function statToPercent(kind: StatTableKind, value: number): number {
  const anchors = ANCHORS[kind];
  const v = Math.max(0, value);
  const [firstX, firstP] = anchors[0];

  // Below the first anchor: scale linearly from the origin.
  if (v <= firstX) return (v / firstX) * firstP;

  // Above the last anchor: clamp to the final value.
  const [lastX, lastP] = anchors[anchors.length - 1];
  if (v >= lastX) return lastP;

  // Otherwise linearly interpolate between the bracketing anchors.
  for (let i = 0; i < anchors.length - 1; i += 1) {
    const [x0, p0] = anchors[i];
    const [x1, p1] = anchors[i + 1];
    if (v >= x0 && v <= x1) {
      const t = (v - x0) / (x1 - x0);
      return p0 + t * (p1 - p0);
    }
  }
  return lastP;
}

/** Build the full staged table (stage value + bonus percent) for display. */
export function buildStatTable(
  kind: StatTableKind,
): Array<{ value: number; pct: number }> {
  return STAT_STAGES.map((value) => ({ value, pct: statToPercent(kind, value) }));
}
