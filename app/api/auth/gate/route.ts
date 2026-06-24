import { execute as checkGate } from "@lib/events/check-gate/action.server";

export async function POST(req: Request) {
  const { wallet } = (await req.json()) as { wallet?: string };
  if (!wallet) {
    return Response.json({ error: "wallet required" }, { status: 400 });
  }
  const gate = await checkGate(wallet);
  return Response.json(gate);
}
