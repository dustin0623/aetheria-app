/**
 * Mareth standalone API server — Node.js HTTP.
 *
 * Routes:
 *   POST /auth/gate            — on-chain token balance check (no signature needed)
 *   POST /auth/login           — SIWS verify + JWT cookie set
 *   POST /auth/claim-username  — new-player username registration
 *   GET  /auth/me              — return current player profile from session cookie
 *   POST /auth/logout          — clear session cookie
 *
 * Session travels as an httpOnly cookie named `mareth_session`.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { verifySession } from "../../lib/modules/auth/session.server";
import { checkGateToken } from "../../lib/modules/auth/gate-check.server";
import { execute as loginExecute } from "../../lib/events/login-player/action.server";
import { execute as claimExecute } from "../../lib/events/claim-username/action.server";
import { findPlayerByWallet, touchLogin } from "../../lib/modules/players/repository.server";

const port = Number(process.env.API_PORT ?? 8787);
const SESSION_COOKIE = "mareth_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

// ── helpers ────────────────────────────────────────────────────────────────

function cors(res: ServerResponse) {
  const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function json(res: ServerResponse, status: number, body: unknown) {
  cors(res);
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk: Buffer) => (raw += chunk.toString()));
    req.on("end", () => {
      try {
        resolve(raw ? (JSON.parse(raw) as T) : ({} as T));
      } catch {
        reject(new Error("invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function getSessionCookie(req: IncomingMessage): string | null {
  const header = req.headers.cookie ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k.trim() === SESSION_COOKIE) return decodeURIComponent(rest.join("=").trim());
  }
  return null;
}

function setSessionCookie(res: ServerResponse, token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${COOKIE_MAX_AGE}${secure}`,
  );
}

function clearSessionCookie(res: ServerResponse) {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
  );
}

// ── request handler ────────────────────────────────────────────────────────

async function handle(req: IncomingMessage, res: ServerResponse) {
  const url = req.url ?? "/";
  const method = req.method ?? "GET";

  // CORS preflight
  if (method === "OPTIONS") {
    cors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  // POST /auth/gate
  if (method === "POST" && url === "/auth/gate") {
    try {
      const { wallet } = await readBody<{ wallet: string }>(req);
      if (!wallet) return json(res, 400, { error: "wallet required" });
      const gate = await checkGateToken(wallet);
      return json(res, 200, {
        passed: gate.passed,
        uiAmount: gate.uiAmount,
        minimum: gate.minimum,
        enforced: gate.enforced ?? true,
        hasAccount: false,
      });
    } catch (e) {
      return json(res, 500, { error: String(e) });
    }
  }

  // POST /auth/login
  if (method === "POST" && url === "/auth/login") {
    try {
      const body = await readBody<{ challenge: unknown; signatureBase58: string }>(req);
      const result = await loginExecute(body as Parameters<typeof loginExecute>[0]);
      if (result.status === "ok") {
        setSessionCookie(res, result.token);
        await touchLogin(result.profile.wallet);
        return json(res, 200, { status: "ok", profile: result.profile });
      }
      return json(res, 200, result);
    } catch (e) {
      return json(res, 500, { error: String(e) });
    }
  }

  // POST /auth/claim-username
  if (method === "POST" && url === "/auth/claim-username") {
    try {
      const body = await readBody<{
        challenge: unknown;
        signatureBase58: string;
        username: string;
      }>(req);
      const result = await claimExecute(body as Parameters<typeof claimExecute>[0]);
      if (result.status === "ok") {
        setSessionCookie(res, result.token);
        return json(res, 200, { status: "ok", profile: result.profile });
      }
      // wallet-already-registered → treat as already-claimed, return profile
      if (result.status === "wallet-already-registered") {
        const profile = await findPlayerByWallet(
          (body.challenge as { wallet: string }).wallet,
        );
        if (profile) {
          return json(res, 200, { status: "wallet-already-claimed", profile });
        }
      }
      return json(res, 200, result);
    } catch (e) {
      return json(res, 500, { error: String(e) });
    }
  }

  // GET /auth/me
  if (method === "GET" && url === "/auth/me") {
    const token = getSessionCookie(req);
    if (!token) return json(res, 401, { error: "no session" });
    const claims = verifySession(token);
    if (!claims) return json(res, 401, { error: "invalid session" });
    try {
      const profile = await findPlayerByWallet(claims.wallet);
      if (!profile) return json(res, 401, { error: "player not found" });
      return json(res, 200, profile);
    } catch (e) {
      return json(res, 500, { error: String(e) });
    }
  }

  // POST /auth/logout
  if (method === "POST" && url === "/auth/logout") {
    clearSessionCookie(res);
    return json(res, 200, { ok: true });
  }

  // Health check
  if (method === "GET" && url === "/") {
    return json(res, 200, { service: "mareth-api", status: "ok" });
  }

  return json(res, 404, { error: "not found" });
}

const server = createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.error("[api] unhandled error", e);
    res.writeHead(500);
    res.end(JSON.stringify({ error: "internal server error" }));
  });
});

server.listen(port, () => {
  console.log(`[api] Mareth API listening on :${port}`);
});

export { server };
