/**
 * Aetheria smart-contract entry point. Mirrors `services/app.js` in the
 * TerraCore reference: one process, one Mongo connection, one heartbeat,
 * everything else wired through `context.ts`.
 *
 * Run with:  bun run server/aetheria-smart-contract/index.ts
 */
import type { IncomingMessage } from "http";
import type { WebSocket as WSSocket } from "ws";
import { config } from "../../lib/config/config";
import { connectDatabase } from "../../lib/config/database";
import { ctx } from "./context";
import {
  attachConnection,
  authenticateUpgrade,
  detachConnection,
  routeMessage,
} from "./lib/gateway";
import { startHeartbeat } from "./lib/heartbeat";
import { loadMaxTick } from "./lib/commit-log";
import { seedTick } from "./lib/tick";

const WS_PORT = config.wsPort;

async function main(): Promise<void> {
  await connectDatabase();
  // eslint-disable-next-line no-console
  console.log("[aetheria-sc] mongo connected");

  const startTick = await loadMaxTick();
  seedTick(startTick);
  // eslint-disable-next-line no-console
  console.log(`[aetheria-sc] tick restored at ${startTick}`);

  // Dynamic import keeps the `ws` runtime out of the SSR/Worker bundle;
  // this file only runs in the standalone Node process started by
  // `bun run server/aetheria-smart-contract/index.ts`.
  const { WebSocketServer } = await import("ws");
  const server = new WebSocketServer({ port: WS_PORT });
  // eslint-disable-next-line no-console
  console.log(`[aetheria-sc] ws listening on :${WS_PORT}`);

  server.on("connection", async (socket: WSSocket, req: IncomingMessage) => {
    const auth = await authenticateUpgrade(req.headers.cookie);
    if (!auth) {
      socket.close(4401, "unauthorized");
      return;
    }
    attachConnection({
      socket: socket as unknown as Parameters<
        typeof attachConnection
      >[0]["socket"],
      playerId: auth.playerId,
      wallet: auth.wallet,
    });
    socket.on("message", (data: Buffer) =>
      routeMessage(auth.playerId, data.toString()),
    );
    socket.on("close", () => detachConnection(auth.playerId));
    socket.on("error", () => detachConnection(auth.playerId));
  });

  const heartbeat = startHeartbeat();

  const shutdown = () => {
    ctx.shuttingDown = true;
    clearInterval(heartbeat);
    server.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("[aetheria-sc] fatal", err);
  process.exit(1);
});
