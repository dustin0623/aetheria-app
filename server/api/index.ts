/**
 * Aetheria standalone API server — Express + swagger-jsdoc.
 *
 * Routes (all prefixed /api/):
 *   POST /api/auth/gate             — on-chain token balance check
 *   POST /api/auth/challenge        — issue a SIWS nonce challenge
 *   POST /api/auth/login            — verify signature + issue session cookie
 *   POST /api/auth/claim-username   — first-login username registration
 *   GET  /api/auth/me               — return current player from session cookie
 *   POST /api/auth/logout           — clear session cookie
 *   GET  /api/docs                  — Swagger UI
 *   GET  /api/docs.json             — raw OpenAPI spec
 */
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
import { config } from "../../lib/config/config";
import { checkGateToken } from "../../lib/shared/auth/gate-check.server";
import { execute as loginExecute } from "../../lib/events/login-player/action.server";
import { execute as claimExecute } from "../../lib/events/claim-username/action.server";
import { execute as getPlayerSession } from "../../lib/events/get-player-session/action.server";
import { execute as touchLoginExecute } from "../../lib/events/touch-login/action.server";
import {
  generateNonce,
  buildChallengeMessage,
  type SiwsChallenge,
} from "../../lib/shared/auth/signature";

const SESSION_COOKIE = "aetheria_session";
const COOKIE_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

// ── Swagger spec ──────────────────────────────────────────────────────────────

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Aetheria API",
      version: "1.0.0",
      description: "REST API for the Aetheria game server",
    },
    servers: [{ url: "/api", description: "API root" }],
    components: {
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: SESSION_COOKIE },
      },
      schemas: {
        Error: {
          type: "object",
          properties: { error: { type: "string" } },
        },
        GateResult: {
          type: "object",
          properties: {
            passed: { type: "boolean" },
            uiAmount: { type: "number" },
            minimum: { type: "number" },
          },
        },
        Challenge: {
          type: "object",
          properties: {
            domain: { type: "string" },
            wallet: { type: "string" },
            nonce: { type: "string" },
            issuedAt: { type: "number" },
            expiresAt: { type: "number" },
          },
        },
        PlayerProfile: {
          type: "object",
          properties: {
            wallet: { type: "string" },
            username: { type: "string" },
            level: { type: "number" },
            scrap: { type: "number" },
          },
        },
      },
    },
  },
  // JSDoc comments in this file are the source of truth for routes
  apis: [__filename],
});

// ── Cookie helpers ─────────────────────────────────────────────────────────────

function setSession(res: express.Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    maxAge: COOKIE_MAX_AGE_MS,
    path: "/",
  });
}

function clearSession(res: express.Response) {
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

// ── App factory ────────────────────────────────────────────────────────────────

export function createApiApp() {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());
  app.use(
    cors({
      origin: config.appClientUrl,
      credentials: true,
    }),
  );

  // ── Swagger UI ────────────────────────────────────────────────────────────

  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get("/api/docs.json", (_req, res) => res.json(swaggerSpec));

  // ── Health ────────────────────────────────────────────────────────────────

  /**
   * @swagger
   * /health:
   *   get:
   *     summary: Health check
   *     tags: [System]
   *     responses:
   *       200:
   *         description: OK
   */
  app.get("/api/health", (_req, res) => res.json({ service: "aetheria-api", status: "ok" }));

  // ── Auth: Gate ────────────────────────────────────────────────────────────

  /**
   * @swagger
   * /auth/gate:
   *   post:
   *     summary: Check if a wallet holds the required token balance
   *     tags: [Auth]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [wallet]
   *             properties:
   *               wallet:
   *                 type: string
   *                 description: Solana wallet public key (base58)
   *     responses:
   *       200:
   *         description: Gate result
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/GateResult'
   *       400:
   *         description: Missing wallet
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   */
  app.post("/api/auth/gate", async (req, res) => {
    const { wallet } = req.body as { wallet?: string };
    if (!wallet) return void res.status(400).json({ error: "wallet is required" });
    try {
      const gate = await checkGateToken(wallet);
      res.json({ passed: gate.passed, uiAmount: gate.uiAmount, minimum: gate.minimum });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // ── Auth: Challenge ───────────────────────────────────────────────────────

  /**
   * @swagger
   * /auth/challenge:
   *   post:
   *     summary: Issue a SIWS nonce challenge for a wallet
   *     tags: [Auth]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [wallet]
   *             properties:
   *               wallet:
   *                 type: string
   *               domain:
   *                 type: string
   *     responses:
   *       200:
   *         description: Challenge object to be signed by the wallet
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Challenge'
   *       400:
   *         description: Missing wallet
   */
  app.post("/api/auth/challenge", (req, res) => {
    const { wallet, domain } = req.body as { wallet?: string; domain?: string };
    if (!wallet) return void res.status(400).json({ error: "wallet is required" });

    const now = Date.now();
    const challenge: SiwsChallenge = {
      domain: domain ?? req.hostname,
      wallet,
      nonce: generateNonce(),
      issuedAt: now,
      expiresAt: now + 5 * 60 * 1000, // 5 minutes
    };
    res.json(challenge);
  });

  // ── Auth: Login ───────────────────────────────────────────────────────────

  /**
   * @swagger
   * /auth/login:
   *   post:
   *     summary: Verify wallet signature and issue a session cookie
   *     tags: [Auth]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [challenge, signatureBase58]
   *             properties:
   *               challenge:
   *                 $ref: '#/components/schemas/Challenge'
   *               signatureBase58:
   *                 type: string
   *     responses:
   *       200:
   *         description: Login result (ok, username-required, gate-insufficient, invalid-signature, challenge-expired)
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 status:
   *                   type: string
   *                 profile:
   *                   $ref: '#/components/schemas/PlayerProfile'
   *       400:
   *         description: Missing fields
   */
  app.post("/api/auth/login", async (req, res) => {
    const { challenge, signatureBase58 } = req.body as {
      challenge?: SiwsChallenge;
      signatureBase58?: string;
    };
    if (!challenge || !signatureBase58)
      return void res.status(400).json({ error: "challenge and signatureBase58 are required" });

    try {
      const result = await loginExecute({ challenge, signatureBase58 });
      if (result.status === "ok") {
        setSession(res, result.token);
        await touchLoginExecute(result.profile.wallet);
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // ── Auth: Claim username ──────────────────────────────────────────────────

  /**
   * @swagger
   * /auth/claim-username:
   *   post:
   *     summary: Register a username for a new wallet (first login)
   *     tags: [Auth]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [challenge, signatureBase58, username]
   *             properties:
   *               challenge:
   *                 $ref: '#/components/schemas/Challenge'
   *               signatureBase58:
   *                 type: string
   *               username:
   *                 type: string
   *                 minLength: 3
   *                 maxLength: 20
   *     responses:
   *       200:
   *         description: Claim result (ok, username-taken, username-invalid, gate-insufficient, etc.)
   *       400:
   *         description: Missing fields
   */
  app.post("/api/auth/claim-username", async (req, res) => {
    const { challenge, signatureBase58, username } = req.body as {
      challenge?: SiwsChallenge;
      signatureBase58?: string;
      username?: string;
    };
    if (!challenge || !signatureBase58 || !username)
      return void res
        .status(400)
        .json({ error: "challenge, signatureBase58 and username are required" });

    try {
      const result = await claimExecute({ challenge, signatureBase58, username });
      if (result.status === "ok") {
        setSession(res, result.token);
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // ── Auth: Me ──────────────────────────────────────────────────────────────

  /**
   * @swagger
   * /auth/me:
   *   get:
   *     summary: Return the authenticated player profile from the session cookie
   *     tags: [Auth]
   *     security:
   *       - cookieAuth: []
   *     responses:
   *       200:
   *         description: Player profile
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PlayerProfile'
   *       401:
   *         description: No valid session
   */
  app.get("/api/auth/me", async (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
    try {
      const result = await getPlayerSession(token);
      if (result.status === "no-token") return void res.status(401).json({ error: "no session" });
      if (result.status === "invalid-token") return void res.status(401).json({ error: "invalid session" });
      if (result.status === "player-not-found") return void res.status(401).json({ error: "player not found" });
      res.json(result.profile);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // ── Auth: Logout ──────────────────────────────────────────────────────────

  /**
   * @swagger
   * /auth/logout:
   *   post:
   *     summary: Clear the session cookie and log out
   *     tags: [Auth]
   *     responses:
   *       200:
   *         description: Logged out
   */
  app.post("/api/auth/logout", (_req, res) => {
    clearSession(res);
    res.json({ ok: true });
  });

  return app;
}

// ── Server entry ──────────────────────────────────────────────────────────────

export async function startApi(port: number) {
  const app = createApiApp();
  app.listen(port, () => {
    console.log(`[api] Aetheria API listening on port ${port}`);
    console.log(`[api] Swagger UI  → http://localhost:${port}/api/docs`);
    console.log(`[api] OpenAPI JSON → http://localhost:${port}/api/docs.json`);
  });
}
