import { cookies } from "next/headers";
import { execute } from "@lib/events/claim-username/action.server";
import type { ClaimUsernameInput } from "@lib/events/claim-username/action.server";
import { config } from "@lib/config/config";

export async function POST(req: Request) {
  const body = (await req.json()) as ClaimUsernameInput;
  const result = await execute(body);

  if (result.status === "ok") {
    const cookieStore = await cookies();
    cookieStore.set("mareth_session", result.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: config.isProduction,
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });
  }

  return Response.json(result);
}
