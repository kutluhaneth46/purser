import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { vaultsOf } from "@/lib/server/chain";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const owner = new URL(req.url).searchParams.get("owner") ?? "";
  try {
    new PublicKey(owner);
  } catch {
    return NextResponse.json({ error: "bad_address" }, { status: 400 });
  }
  try {
    return NextResponse.json({ vaults: await vaultsOf(owner) });
  } catch {
    return NextResponse.json({ error: "rpc" }, { status: 502 });
  }
}
