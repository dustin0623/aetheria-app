/**
 * Helius webhook — deposit watcher on GAME_TREASURY_ADDRESS.
 *
 * NOTE: The deposit-credit logic uses `@solana/spl-token`, `@solana/web3.js`,
 * and `mongoose`, none of which can be bundled for the Cloudflare Workers
 * SSR/Nitro target (rpc-websockets lacks worker/workerd export conditions;
 * mongoose needs raw TCP). This route handler is therefore a thin shim that
 * returns 503 when invoked in the Worker runtime. Point Helius at the
 * standalone API runtime (`server/api/`) — see Phase 1 notes in
 * src/content/mareth-implementation.md — which exposes the same path and
 * runs the full credit-deposit pipeline on Node.
 *
 * Auth-header check is kept here so a misconfigured webhook still fails 401
 * (not 503), making it easy to tell "wrong secret" from "wrong host".
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/webhooks/helius")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { config } = await import("@lib/config/config");
        const auth = request.headers.get("authorization") ?? "";
        if (
          !config.heliusWebhookSecret ||
          auth !== config.heliusWebhookSecret
        ) {
          return new Response("Unauthorized", { status: 401 });
        }
        return new Response(
          JSON.stringify({
            ok: false,
            error:
              "Helius webhook must target the standalone API runtime (server/api/), not the Cloudflare Worker SSR endpoint.",
          }),
          {
            status: 503,
            headers: { "content-type": "application/json" },
          },
        );
      },
    },
  },
});
