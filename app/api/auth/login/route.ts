import { cookies } from "next/headers";
import { execute } from "@lib/events/login-player/action.server";
import type { SiwsChallenge } from "@lib/modules/auth/signature";
import { config } from "@lib/config/config";

export async function POST(req: Request) {
  const { challenge, signatureBase58 } = (await req.json()) as {
    challenge: SiwsChallenge;
    signatureBase58: string;
  };

  const result = await execute({ challenge, signatureBase58 });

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
