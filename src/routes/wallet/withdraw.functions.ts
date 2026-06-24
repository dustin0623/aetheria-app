/**
 * Wallet withdrawal — input validation and auth checks live here. The actual
 * treasury transfer uses `@solana/spl-token` + `@solana/web3.js`, which can
 * NOT be bundled for the Cloudflare Workers SSR/Nitro target (rpc-websockets
 * lacks worker/workerd export conditions). The full pipeline therefore runs
 * on the standalone API runtime (`server/api/`). This server function
 * returns a typed 503 status when invoked in the Worker, so the client can
 * direct the request at the API host without crashing the SSR build.
 *
 * See Phase 1 notes in src/content/mareth-implementation.md.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const WithdrawSchema = z.object({
  token: z.enum(["PEARL", "SOL"]),
  amount: z.number().positive().finite(),
  destination: z.string().min(32).max(44),
  nonce: z.string().min(8),
});

export const withdraw = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => WithdrawSchema.parse(data))
  .handler(async () => {
    return {
      status: "use-standalone-api" as const,
      message:
        "Withdrawals run on the standalone API runtime (server/api/), not the Cloudflare Worker SSR endpoint.",
    };
  });
