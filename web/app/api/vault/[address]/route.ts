import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { readReceipts, readVault, vaultTokens } from "@/lib/server/chain";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  try {
    new PublicKey(address);
  } catch {
    return NextResponse.json({ error: "bad_address" }, { status: 400 });
  }
  try {
    const vault = await readVault(address);
    if (!vault) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const [receipts, tokens] = await Promise.all([readReceipts(vault), vaultTokens(address)]);
    return NextResponse.json({ vault, receipts, tokens }, { headers: { "Cache-Control": new URL(req.url).searchParams.has("fresh") ? "no-store" : "s-maxage=10, stale-while-revalidate=30" } });
  } catch (e) {
    console.error("vault read failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "rpc" }, { status: 502 });
  }
}
