/**
 * Unified server entry point.
 * Run with: pnpm run server:start  (tsx server/index.ts)
 *
 * Starts three subsystems in a single Node.js process:
 *   1. HTTP API      — REST endpoints, Helius webhook receiver
 *   2. WebSocket     — aetheria-smart-contract game server
 *   3. Worker        — scheduled jobs (gate-sweep, lb-rewards, price-oracle)
 */
import { createServer as createHttpServer } from "node:http";
import { WebSocketServer } from "ws";
import { startScheduler } from "./worker/scheduler";
import { runGateSweep } from "./worker/jobs/gate-sweep";
import { runLbRewards } from "./worker/jobs/lb-rewards";

// ─── Config ────────────────────────────────────────────────────────────────
const API_PORT = Number(process.env.API_PORT ?? 8787);
const WS_PORT = Number(process.env.WS_PORT ?? 8788);

// ─── 1. HTTP API ────────────────────────────────────────────────────────────
function startApi() {
  const server = createHttpServer((req, res) => {
    // Health check
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok", service: "aetheria-api" }));
      return;
    }

    // Helius webhook — deposit watcher
    if (req.method === "POST" && req.url === "/webhooks/helius") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        try {
          const payload = JSON.parse(body);
          console.log("[api] helius webhook received", payload?.length ?? 0, "events");
          // TODO: hand off to server/aetheria-smart-contract/lib/webhooks.ts
        } catch (err) {
          console.error("[api] helius webhook parse error:", err);
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      });
      return;
    }

    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  });

  server.listen(API_PORT, () => {
    console.log(`[api] HTTP API listening on :${API_PORT}`);
  });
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
  startApi();
  startWs();
  startWorker();
  console.log("[server] all subsystems started");
}

main().catch((err) => {
  console.error("[server] fatal startup error:", err);
  process.exit(1);
});
