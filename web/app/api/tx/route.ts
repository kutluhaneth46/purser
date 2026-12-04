import { NextResponse } from "next/server";
import { buildTransaction, type Action } from "@/lib/server/chain";

export const dynamic = "force-dynamic";

const KINDS = new Set(["initVault", "setPolicy", "setAgent", "pause", "unpause", "openTokenAccount", "withdraw"]);

export async function POST(req: Request) {
  let body: Action;
  try {
    body = (await req.json()) as Action;
    if (!body || !KINDS.has(body.kind)) throw new Error("kind");
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  try {
    return NextResponse.json(await buildTransaction(body));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "build";
    return NextResponse.json({ error: "build", detail: msg.slice(0, 200) }, { status: 400 });
  }
}
