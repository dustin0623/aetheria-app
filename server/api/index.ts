/**
 * Standalone API runtime — Phase 0 stub.
 * Webhooks (Helius deposit-watcher) and realtime endpoints land here later.
 * The TanStack Start app already serves HTTP via `vite dev` / `vite build`.
 */
import { createServer } from "node:http";

const port = Number(process.env.API_PORT ?? 8787);

const server = createServer((_req, res) => {
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ service: "mareth-api", phase: 0, status: "ok" }));
});

server.listen(port, () => {
  console.log(`[api] Mareth API stub listening on :${port}`);
});
