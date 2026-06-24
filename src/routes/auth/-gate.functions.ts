/**
 * Pre-signature gate check — POSTs to the standalone API server.
 * Runs on-chain token-balance check and reports whether a player doc exists.
 */
const API_BASE = import.meta.env.APP_API_URL ?? "http://localhost:8787";

export interface GateCheckResult {
  passed: boolean;
  uiAmount: number;
  minimum: number;
  enforced: boolean;
  hasAccount: boolean;
}

export async function checkWalletGate(wallet: string): Promise<GateCheckResult> {
  const res = await fetch(`${API_BASE}/api/auth/gate`, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet }),
  });
  if (!res.ok) throw new Error(`[auth] gate check failed: ${res.status}`);
  return res.json() as Promise<GateCheckResult>;
}
