/**
 * Worker runtime.
 *
 * Per the implementation plan there is NO Solana stream / Anchor log
 * router — players never sign gameplay instructions. The worker is just
 * a scheduler plus the deposit-watcher webhook (handled in `server/api`).
 *
 * Scheduled jobs registered here:
 *   - gate-sweep      every 10 min (Phase 1)
 *   - lb-rewards      every 15 min (Phase 12 — live)
 *   - price-oracle    every  5 min (Phase 8 — placeholder slot)
 */
import { runGateSweep } from "./jobs/gate-sweep";
import { runLbRewards } from "./jobs/lb-rewards";
import { startScheduler } from "./scheduler";

async function main() {
  console.log("[worker] Mareth worker started.");

  startScheduler({
    jobs: [
      {
        name: "gate-sweep",
        intervalMs: 10 * 60 * 1000,
        runOnStart: true,
        run: async () => {
          const res = await runGateSweep();
          console.log(
            `[worker] gate-sweep checked=${res.checked} revoked=${res.revoked} restored=${res.restored}`,
          );
        },
      },
      {
        name: "lb-rewards",
        intervalMs: 15 * 60 * 1000,
        run: runLbRewards,
      },
      {
        name: "price-oracle",
        intervalMs: 5 * 60 * 1000,
        run: async () => {
          // no-op until Phase 8 sub-phase ships the live oracle.
        },
      },
    ],
  });
}

main().catch((err) => {
  console.error("[worker] fatal:", err);
  process.exit(1);
});
