import { cookies } from "next/headers";
import { execute as getPlayerSession } from "@lib/events/get-player-session/action.server";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get("mareth_session")?.value;

  const result = await getPlayerSession(token);

  if (result.status === "no-token") {
    return Response.json({ error: "no session" }, { status: 401 });
  }
  if (result.status === "invalid-token") {
    return Response.json({ error: "invalid session" }, { status: 401 });
  }
  if (result.status === "player-not-found") {
    return Response.json({ error: "player not found" }, { status: 401 });
  }

  return Response.json(result.profile);
}
