/** Turns raw CoinGecko responses into the numbers the vault checks. */
import type { RecordedResponse } from "./coingecko.ts";
import { toMicroUsd } from "./units.ts";

export interface PoolFacts {
  poolAddress: string;
  poolName: string;
  liquidityUsd: bigint;
  createdAt: number;
}

export interface TokenRisk {
  mintAuthority: string;
  freezeAuthority: string;
  isHoneypot: string;
  top10Pct: number | null;
  gtScore: number | null;
}

export function parseTokenPrice(r: RecordedResponse, address: string): bigint {
  const prices = JSON.parse(r.body)?.data?.attributes?.token_prices ?? {};
  const v = prices[address];
  if (v === undefined || v === null) throw new Error(`no CoinGecko onchain price for ${address}`);
  return toMicroUsd(String(v));
}

export function parseSimplePrice(r: RecordedResponse, coinId: string): bigint {
  const v = JSON.parse(r.body)?.[coinId]?.usd;
  if (typeof v !== "number") throw new Error(`no CoinGecko market price for ${coinId}`);
  return toMicroUsd(v);
}

/**
 * Reference pool for a token: the pool with the most real trading in the last
 * 24 hours. Reserve alone is not trusted, because pools paired with
 * worthless tokens can report billions in reserve while barely trading.
 */
export function parseReferencePool(r: RecordedResponse): PoolFacts {
  const pools: any[] = JSON.parse(r.body)?.data ?? [];
  if (pools.length === 0) throw new Error("token has no pools on CoinGecko");
  const vol = (p: any) => Number(p.attributes?.volume_usd?.h24 ?? 0);
  let best = pools[0];
  for (const p of pools) if (vol(p) > vol(best)) best = p;
  const a = best.attributes;
  const reserve = String(a.reserve_in_usd ?? "0");
  return {
    poolAddress: a.address,
    poolName: a.name,
    liquidityUsd: BigInt(reserve.split(".")[0] || "0"),
    createdAt: Math.floor(Date.parse(a.pool_created_at) / 1000),
  };
}

export function parseTokenRisk(r: RecordedResponse): TokenRisk {
  const a = JSON.parse(r.body)?.data?.attributes ?? {};
  const top10 = a.holders?.distribution_percentage?.top_10;
  return {
    mintAuthority: String(a.mint_authority ?? "unknown"),
    freezeAuthority: String(a.freeze_authority ?? "unknown"),
    isHoneypot: String(a.is_honeypot ?? "unknown"),
    top10Pct: top10 === undefined || top10 === null ? null : Number(top10),
    gtScore: typeof a.gt_score === "number" ? a.gt_score : null,
  };
}

/**
 * Reasons the agent refuses before it even asks the vault. Empty means fine.
 * Authority checks apply to tokens the agent is buying. Paying out a stablecoin
 * the owner already holds skips them, since issuers such as Circle keep both
 * authorities on purpose.
 */
export function riskFlags(risk: TokenRisk, maxTop10Pct: number, buying = true): string[] {
  const flags: string[] = [];
  if (buying && risk.mintAuthority === "yes") flags.push("mint authority is still live");
  if (buying && risk.freezeAuthority === "yes") flags.push("freeze authority is still live");
  if (risk.isHoneypot === "yes") flags.push("flagged as honeypot");
  if (buying && risk.top10Pct !== null && risk.top10Pct > maxTop10Pct)
    flags.push(`top 10 holders own ${risk.top10Pct.toFixed(1)} percent`);
  return flags;
}
