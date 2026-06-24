import { cookies } from "next/headers";
import { verifySession } from "@lib/modules/auth/session.server";
import { findPlayerByWallet } from "@lib/modules/players/repository.server";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get("mareth_session")?.value;
  if (!token) {
    return Response.json({ error: "no session" }, { status: 401 });
  }

  const claims = verifySession(token);
  if (!claims) {
    return Response.json({ error: "invalid session" }, { status: 401 });
  }

  const profile = await findPlayerByWallet(claims.wallet);
  if (!profile) {
    return Response.json({ error: "player not found" }, { status: 401 });
  }

  return Response.json(profile);
}
