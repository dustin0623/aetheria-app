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
  sessionMaxAgeSeconds: 60 * 60 * 24 * 7, // 7 days

  get solanaRpcUrl() {
    return optional("SOLANA_RPC_URL", "https://api.mainnet-beta.solana.com");
  },
  get solanaWsUrl() {
    return optional("SOLANA_WS_URL", "");
  },

  get tokenContractAddress() {
    return required("TOKEN_CONTRACT_ADDRESS");
  },
  get tokenMinimum() {
    const raw = optional("TOKEN_MINIMUM", "1000");
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 1000;
  },
  /** Legacy alias for `tokenMinimum`. */
  get gateTokenMinimum() {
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
