/**
 * Deterministic RNG (ported from TerraCore shared/rng.js).
 * Every combat / quest / loot roll seeds from a server-generated string
 * (requestId@timestamp@nonce) so outcomes are reproducible and auditable.
 */
import seedrandom from "seedrandom";

export function createSeed(requestId: string, nonce: number | string = 0): string {
  return `${requestId}@${Date.now()}@${nonce}`;
}

export function rollDice(seed: string, lowerBound = 0.01, upperBound = 1): number {
  const rng = seedrandom(seed);
  const r = rng();
  return Math.max(lowerBound, Math.min(upperBound, r));
}

export function adjustedRoll(seed: string, modifier: number): number {
  const base = rollDice(seed);
  return Math.max(0, Math.min(1, base + modifier));
}

export function generateRandomNumber(seed: string, min: number, max: number): number {
  const rng = seedrandom(seed);
  return Math.floor(rng() * (max - min + 1)) + min;
}
