/** Proves a receipt: the saved CoinGecko responses must hash to the onchain source hash and give the same numbers. */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { hashEvidence } from "./coingecko.ts";
import { parseTokenPrice } from "./market.ts";

export interface VerifyResult {
  ok: boolean;
  checks: string[];
}

export function verifyEvidence(evidenceDir: string, sourceHashHex: string, priceUsd: bigint, reference: string): VerifyResult {
  const checks: string[] = [];
  const path = resolve(evidenceDir, `${sourceHashHex}.json`);
  if (!existsSync(path)) return { ok: false, checks: [`no evidence file for ${sourceHashHex}`] };
  const file = JSON.parse(readFileSync(path, "utf8"));
  const recomputed = hashEvidence({ purpose: file.purpose, responses: file.responses }).toString("hex");
  const hashOk = recomputed === sourceHashHex;
  checks.push(`hash of saved responses ${hashOk ? "matches" : "DOES NOT match"} the receipt`);
  const priceResponse = file.responses.find((r: any) => r.endpoint.startsWith("/onchain/simple/networks/solana/token_price/"));
  let priceOk = false;
  if (priceResponse) {
    const p = parseTokenPrice(priceResponse, reference);
    priceOk = p === priceUsd;
    checks.push(`price in saved response ${p} ${priceOk ? "equals" : "DIFFERS from"} receipt price ${priceUsd}`);
  }
  for (const r of file.responses) checks.push(`source ${r.endpoint} request id ${r.requestId ?? "none"} data id ${r.dataId ?? "none"}`);
  return { ok: hashOk && priceOk, checks };
}
