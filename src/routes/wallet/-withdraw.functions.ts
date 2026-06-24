/**
 * Wallet withdrawal — delegates to the standalone Node.js API server.
 * Solana SPL-Token + rpc-websockets cannot be bundled for the browser bundle,
 * so the actual treasury transfer runs server-side in server/api/.
 */
import { z } from "zod";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8787";

const WithdrawSchema = z.object({
  token: z.enum(["PEARL", "SOL"]),
  amount: z.number().positive().finite(),
  destination: z.string().min(32).max(44),
  nonce: z.string().min(8),
});

export type WithdrawInput = z.infer<typeof WithdrawSchema>;

export type WithdrawResult =
  | { status: "ok"; signature: string }
  | { status: "insufficient-balance" }
  | { status: "error"; message: string };

export async function withdraw(input: WithdrawInput): Promise<WithdrawResult> {
  WithdrawSchema.parse(input);
  const res = await fetch(`${API_BASE}/wallet/withdraw`, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`[wallet] withdraw failed: ${res.status}`);
  return res.json() as Promise<WithdrawResult>;
}
