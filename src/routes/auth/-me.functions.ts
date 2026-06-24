/**
 * `me` — fetches the current session's player profile (or null) by calling
 * the API. The API reads the httpOnly session cookie from the request.
 */
import type { PublicPlayerProfile } from "@lib/modules/players/types";

const API_BASE = import.meta.env.APP_API_URL ?? "http://localhost:8787";

export async function me(): Promise<PublicPlayerProfile | null> {
  const res = await fetch(`${API_BASE}/api/auth/me`, {
    method: "GET",
    credentials: "include",
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`[auth] me failed: ${res.status}`);
  return res.json() as Promise<PublicPlayerProfile | null>;
}
