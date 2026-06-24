/**
 * Monotonic commit counter + RNG seed builder. Replaces TerraCore's
 * `blockId@trxId` seed source. Identical (tick, requestId, label) ->
 * identical seed, so any historical event in `event-log` can be replayed
 * deterministically.
 */
import { ctx } from "../context";

export function nextTick(): number {
  ctx.tick += 1;
  ctx.lastCommitAt = Date.now();
  return ctx.tick;
}

export function currentTick(): number {
  return ctx.tick;
}

/** Initialise the in-memory counter from the persisted commit log so
 *  `tick` stays monotonic across process restarts. Called once on boot. */
export function seedTick(value: number): void {
  ctx.tick = Math.max(ctx.tick, value);
}

export function buildSeed(
  tick: number,
  requestId: string,
  label: string,
): string {
  return `tick:${tick}@req:${requestId}@${label}`;
}