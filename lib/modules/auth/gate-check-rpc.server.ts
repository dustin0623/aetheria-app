/**
 * Worker-safe Solana token-gate check.
 *
 * Uses raw Solana JSON-RPC over `fetch` — NOT `@solana/web3.js`, which cannot
 * be bundled for the Cloudflare Workers SSR target. Sums every SPL token
 * account the wallet owns for the gate mint and compares to a UI-amount
 * threshold.
 *
 * Configuration is read at call time (never at module scope, per the Worker
 * env-injection model):
 *   GATE_TOKEN_MINT  (or PEARL_MINT / TOKEN_CONTRACT_ADDRESS) — required mint
 *   GATE_TOKEN_MINIMUM                                        — threshold (default 1000)
 *   SOLANA_RPC_URL                                            — defaults to mainnet-beta
 *
 * When no gate mint is configured the gate is DISABLED: any wallet that proves
 * ownership via signature passes. This lets real sign-in work out of the box
 * before a $PEARL mint is deployed; set GATE_TOKEN_MINT to switch it on.
 */

export interface GateResult {
  passed: boolean;
  uiAmount: number;
  minimum: number;
  /** false when no gate mint is configured (sign-in open to any verified wallet). */
  enforced: boolean;
}

function readEnv(name: string): string | undefined {
  const v = process.env[name];
  return v && v.length > 0 ? v : undefined;
}

export async function checkGateToken(wallet: string): Promise<GateResult> {
  const mint =
    readEnv("GATE_TOKEN_MINT") ??
    readEnv("PEARL_MINT") ??
    readEnv("TOKEN_CONTRACT_ADDRESS");
  const minimum = Number(readEnv("GATE_TOKEN_MINIMUM") ?? "1000");

  if (!mint) {
    return { passed: true, uiAmount: 0, minimum, enforced: false };
  }

  const rpc = readEnv("SOLANA_RPC_URL") ?? "https://api.mainnet-beta.solana.com";

  const res = await fetch(rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTokenAccountsByOwner",
      params: [wallet, { mint }, { encoding: "jsonParsed" }],
    }),
  });

  if (!res.ok) {
    throw new Error(`Solana RPC error (${res.status}) while checking token gate`);
  }

  const json = (await res.json()) as {
    error?: { message?: string };
    result?: {
      value?: Array<{
        account?: {
          data?: { parsed?: { info?: { tokenAmount?: { uiAmount?: number | null } } } };
        };
      }>;
    };
  };

  if (json.error) {
    throw new Error(json.error.message ?? "Solana RPC returned an error");
  }

  let uiAmount = 0;
  for (const acc of json.result?.value ?? []) {
    const amt = acc?.account?.data?.parsed?.info?.tokenAmount?.uiAmount;
    if (typeof amt === "number") uiAmount += amt;
  }

  return { passed: uiAmount >= minimum, uiAmount, minimum, enforced: true };
}
