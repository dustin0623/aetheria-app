/**
 * Phase 5 — tiny scheduler for the standalone worker process.
 *
 * Mirrors the heartbeat pattern in TerraCore's `services/app.js`: tracks
 * the last successful tick across all registered jobs; if no job ticks
 * within `heartbeatMs`, the process exits so the host (pm2 / systemd)
 * restarts it.
 */

export interface ScheduledJob {
  name: string;
  intervalMs: number;
  run: () => Promise<void>;
  /** If true, runs once immediately on start before the interval kicks in. */
  runOnStart?: boolean;
}

export interface SchedulerOptions {
  jobs: ScheduledJob[];
  /** Heartbeat threshold; default 60s. */
  heartbeatMs?: number;
  /** Test hook so we can stop the scheduler. */
  signal?: AbortSignal;
}

export function startScheduler(options: SchedulerOptions): () => void {
  const heartbeatMs = options.heartbeatMs ?? 60_000;
  let lastTick = Date.now();
  const handles: ReturnType<typeof setInterval>[] = [];

  const wrap = (job: ScheduledJob) => async () => {
    try {
      await job.run();
      lastTick = Date.now();
      console.log(`[scheduler] ${job.name} ok`);
    } catch (err) {
      console.error(`[scheduler] ${job.name} failed:`, err);
    }
  };

  for (const job of options.jobs) {
    const tick = wrap(job);
    if (job.runOnStart) void tick();
    handles.push(setInterval(tick, job.intervalMs));
  }

  const heartbeat = setInterval(() => {
    if (Date.now() - lastTick > heartbeatMs) {
      console.error(
        `[scheduler] heartbeat stalled (>${heartbeatMs}ms) — exiting for restart`,
      );
      process.exit(1);
    }
  }, Math.max(5_000, Math.floor(heartbeatMs / 4)));
  handles.push(heartbeat);

  const stop = () => {
    for (const h of handles) clearInterval(h);
  };
  options.signal?.addEventListener("abort", stop);
  return stop;
}
