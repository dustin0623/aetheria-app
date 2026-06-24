/**
 * Centralized configuration.
 * THIS IS THE ONLY FILE ALLOWED TO READ process.env.
 *
 * Demo / testing phase: the login flow uses `mongodbUri`, `jwtSecret`,
 * `tokenContractAddress`, `tokenMinimum`. The treasury / PEARL / Helius
 * getters remain so deposit + withdrawal modules still typecheck — they
 * will only throw `Missing required env var` if those features are wired.
 */

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

function optional(name: string, fallback = ""): string {
  return process.env[name] ?? fallback;
}

export const config = {
  // ── Runtime environment ────────────────────────────────────
  get nodeEnv() {
    return process.env.NODE_ENV ?? "development";
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },

  // ── Active (login + game) ──────────────────────────────────
  get mongodbUri() {
    return required("MONGODB_URI");
  },
  /** Legacy alias for `mongodbUri` — kept so older modules keep building. */
  get mongoUri() {
    return required("MONGODB_URI");
  },

  get jwtSecret() {
    return required("JWT_SECRET");
  },
  /** Legacy alias for `jwtSecret`. */
  get sessionSecret() {
    return required("JWT_SECRET");
  },
  /**
   * Worker-safe session secret. Returns JWT_SECRET when set; in non-production
   * it falls back to a dev secret so local preview works without config. In
   * production a missing secret throws.
   */
  get sessionSecretOrDevFallback() {
    const s = process.env.JWT_SECRET;
    if (s && s.length > 0) return s;
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET is required in production");
    }
    return "mareth-dev-jwt-secret-change-me";
  },
  sessionMaxAgeSeconds: 60 * 60 * 24 * 7, // 7 days

  get solanaRpcUrl() {
    return optional("SOLANA_RPC_URL", "https://api.mainnet-beta.solana.com");
  },
  get solanaWsUrl() {
    return optional("SOLANA_WS_URL", "");
  },

  // ── Server ports & client URL (standalone Node runtimes) ───
  get apiPort() {
    const n = Number(optional("API_PORT", "8787"));
    return Number.isFinite(n) && n > 0 ? n : 8787;
  },
  get wsPort() {
    const n = Number(optional("WS_PORT", "8788"));
    return Number.isFinite(n) && n > 0 ? n : 8788;
  },
  get appClientUrl() {
    return optional("APP_CLIENT_URL", "http://localhost:3000");
  },

  // ── Token gate (worker-safe RPC check) ─────────────────────
  /**
   * Resolves the gate mint without throwing: GATE_TOKEN_MINT, then PEARL_MINT,
   * then TOKEN_CONTRACT_ADDRESS. Empty string means the gate is disabled.
   */
  get gateTokenMint() {
    return (
      optional("GATE_TOKEN_MINT") ||
      optional("PEARL_MINT") ||
      optional("TOKEN_CONTRACT_ADDRESS")
    );
  },

  get tokenContractAddress() {
    return required("TOKEN_CONTRACT_ADDRESS");
  },
  get tokenMinimum() {
    const raw = optional("TOKEN_MINIMUM", "1000");
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 1000;
  },
  /**
   * Gate threshold. Prefers GATE_TOKEN_MINIMUM (worker-safe RPC check), then
   * falls back to TOKEN_MINIMUM. Defaults to 1000.
   */
  get gateTokenMinimum() {
    const raw = process.env.GATE_TOKEN_MINIMUM;
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return this.tokenMinimum;
  },

  // ── Dormant (deposits / withdrawals — not wired in this phase) ──
  get heliusApiKey() {
    return optional("HELIUS_API_KEY", "");
  },
  get heliusWebhookSecret() {
    return optional("HELIUS_WEBHOOK_SECRET", "");
  },
  get pearlMint() {
    return optional("PEARL_MINT", "");
  },
  get merkleTreeAddress() {
    return optional("MERKLE_TREE_ADDRESS", "");
  },
  get gameTreasuryAddress() {
    return required("GAME_TREASURY_ADDRESS");
  },
  get gameTreasuryPrivateKey() {
    return required("GAME_TREASURY_PRIVATE_KEY");
  },
  get leaderboardTreasuryAddress() {
    return optional("LEADERBOARD_TREASURY_ADDRESS", "");
  },
  get leaderboardTreasuryPrivateKey() {
    return optional("LEADERBOARD_TREASURY_PRIVATE_KEY", "");
  },
  withdrawalRatePerHour: 5,
} as const;

export type AppConfig = typeof config;
