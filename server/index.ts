/**
 * Unified server entry point.
 * Run with: pnpm run server:start  (tsx server/index.ts)
 *
 * Starts three subsystems in a single Node.js process:
 *   1. HTTP API      — REST endpoints, Helius webhook receiver
 *   2. WebSocket     — aetheria-smart-contract game server
 *   3. Worker        — scheduled jobs (gate-sweep, lb-rewards, price-oracle)
 */
import { WebSocketServer } from "ws";
import { config } from "../lib/config/config";
import { startApi } from "./api/index";
import { startScheduler } from "./worker/scheduler";
import { runGateSweep } from "./worker/jobs/gate-sweep";
import { runLbRewards } from "./worker/jobs/lb-rewards";

// ─── Config ────────────────────────────────────────────────────────────────
const API_PORT = config.apiPort;
const WS_PORT = config.wsPort;

// ─── 1. HTTP API ────────────────────────────────────────────────────────────
async function bootApi() {
  await startApi(API_PORT);
}

// ─── 2. WebSocket game server ───────────────────────────────────────────────
function startWs() {
  const wss = new WebSocketServer({ port: WS_PORT });

  wss.on("listening", () => {
    console.log(`[ws] WebSocket game server listening on :${WS_PORT}`);
  });

  wss.on("connection", (socket, req) => {
    const ip = req.socket.remoteAddress ?? "unknown";
    console.log(`[ws] client connected from ${ip} (total: ${wss.clients.size})`);

    socket.on("message", (data) => {
      // TODO: route to server/aetheria-smart-contract/lib/handlers.ts
      console.log(`[ws] message from ${ip}:`, data.toString().slice(0, 120));
    });

    socket.on("close", () => {
      console.log(`[ws] client disconnected (total: ${wss.clients.size})`);
    });

    socket.on("error", (err) => {
      console.error(`[ws] socket error from ${ip}:`, err.message);
    });
  });
}

// ─── 3. Worker / scheduler ──────────────────────────────────────────────────
function startWorker() {
  console.log("[worker] scheduler started");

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
          // no-op until Phase 8 live oracle ships
        },
      },
    ],
  });
}

// ─── Boot ───────────────────────────────────────────────────────────────────
async function main() {
  console.log("[server] booting aetheria server...");
  await bootApi();
  startWs();
  startWorker();
  console.log("[server] all subsystems started");
}

main().catch((err) => {
  console.error("[server] fatal startup error:", err);
  process.exit(1);
});
