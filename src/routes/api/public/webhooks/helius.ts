/**
 * Helius webhook handler stub.
 *
 * In the Vite CSR build there is no server-side route handler.
 * The real Helius webhook endpoint lives in server/index.ts (POST /webhooks/helius),
 * which runs via `pnpm run server:start`.
 *
 * Point your Helius webhook at: http://<your-server>:8787/webhooks/helius
 *
 * This file is kept so TanStack Router does not produce a missing-route warning
 * if anything references "/api/public/webhooks/helius" client-side.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/webhooks/helius")({
  component: () => null,
});
