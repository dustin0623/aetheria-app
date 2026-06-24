import { checkGateToken } from "@lib/modules/auth/gate-check.server";

export async function POST(req: Request) {
  const { wallet } = (await req.json()) as { wallet?: string };
  if (!wallet) {
    return Response.json({ error: "wallet required" }, { status: 400 });
  }
  const gate = await checkGateToken(wallet);
  return Response.json(gate);
}
