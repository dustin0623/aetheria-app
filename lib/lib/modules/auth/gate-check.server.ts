/**
 * Token gate check. A wallet must hold >= 1000 units (UI amount) of
 * TOKEN_CONTRACT_ADDRESS to access Mareth. Cached for 60s per wallet
 * to avoid hammering the Solana RPC.
 */
import { Connection, PublicKey } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
} from "@solana/spl-token";
import { config } from "../../config/config";

interface CacheEntry {
  uiAmount: number;
  passed: boolean;
  at: number;
}

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, CacheEntry>();

let _conn: Connection | null = null;
function conn(): Connection {
  if (!_conn) _conn = new Connection(config.solanaRpcUrl, "confirmed");
  return _conn;
}

export interface GateResult {
  passed: boolean;
  uiAmount: number;
  minimum: number;
  cached: boolean;
}

export async function checkGateToken(wallet: string): Promise<GateResult> {
  const now = Date.now();
  const cached = cache.get(wallet);
  if (cached && now - cached.at < CACHE_TTL_MS) {
    return {
      passed: cached.passed,
      uiAmount: cached.uiAmount,
      minimum: config.gateTokenMinimum,
      cached: true,
    };
  }

  const owner = new PublicKey(wallet);
  const mint = new PublicKey(config.tokenContractAddress);

  let uiAmount = 0;
  // Sum all token accounts owned by this wallet for the mint (covers
  // both SPL Token and Token-2022 program accounts).
  for (const programId of [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID]) {
    const accounts = await conn().getParsedTokenAccountsByOwner(owner, {
      mint,
      programId,
    });
    for (const acc of accounts.value) {
      const info = acc.account.data.parsed?.info?.tokenAmount;
      if (info?.uiAmount) uiAmount += info.uiAmount;
    }
  }

  const passed = uiAmount >= config.gateTokenMinimum;
  cache.set(wallet, { uiAmount, passed, at: now });
  return { passed, uiAmount, minimum: config.gateTokenMinimum, cached: false };
}

export function clearGateCache(wallet?: string) {
  if (wallet) cache.delete(wallet);
  else cache.clear();
}
