/**
 * Worker-safe session JWT.
 *
 * HS256 signing via Web Crypto SubtleCrypto (workerd-friendly). The signing
 * key comes from `process.env.JWT_SECRET` — required in every environment.
 * A short dev fallback is allowed only in non-production to keep local
 * preview frictionless; production must set the secret.
 */

export interface SessionClaims {
  wallet: string;
  username?: string;
  iat: number;
  exp: number;
}

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
const DEV_FALLBACK_SECRET = "mareth-dev-jwt-secret-change-me";

const enc = new TextEncoder();

function bytes(s: string): BufferSource {
  return enc.encode(s) as unknown as BufferSource;
}

function base64UrlEncode(buf: Uint8Array): string {
  let bin = "";
  for (const b of buf) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function getSecret(): string {
  const s = process.env.JWT_SECRET;
  if (s && s.length > 0) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET is required in production");
  }
  return DEV_FALLBACK_SECRET;
}

async function hmacKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    bytes(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function issueSession(payload: {
  wallet: string;
  username?: string;
}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const claims: SessionClaims = {
    wallet: payload.wallet,
    username: payload.username,
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS,
  };
  const header = base64UrlEncode(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = base64UrlEncode(enc.encode(JSON.stringify(claims)));
  const data = `${header}.${body}`;
  const key = await hmacKey();
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, bytes(data)));
  return `${data}.${base64UrlEncode(sig)}`;
}

export async function verifySession(token: string): Promise<SessionClaims | null> {
  try {
    const [header, body, sig] = token.split(".");
    if (!header || !body || !sig) return null;
    const key = await hmacKey();
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlDecode(sig) as unknown as BufferSource,
      bytes(`${header}.${body}`),
    );
    if (!valid) return null;
    const claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(body))) as SessionClaims;
    if (claims.exp * 1000 < Date.now()) return null;
    return claims;
  } catch {
    return null;
  }
}

export const SESSION_MAX_AGE = SESSION_MAX_AGE_SECONDS;
