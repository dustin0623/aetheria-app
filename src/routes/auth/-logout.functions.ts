/**
 * Logout — calls the API to clear the httpOnly session cookie.
 */
const API_BASE = import.meta.env.APP_API_URL ?? "http://localhost:8787";

export async function logout(): Promise<{ ok: true }> {
  const res = await fetch(`${API_BASE}/api/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) throw new Error(`[auth] logout failed: ${res.status}`);
  return res.json() as Promise<{ ok: true }>;
}
