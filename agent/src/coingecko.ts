/**
 * Thin CoinGecko API client that keeps every raw response so a decision can be
 * proven later. The API key is sent as a header and never logged or stored.
 */
import { createHash } from "node:crypto";

export interface RecordedResponse {
  /** Path and query, without the key. */
  endpoint: string;
  status: number;
  /** `x-request-id` header CoinGecko returns for the call. */
  requestId: string | null;
  /** `data.id` from the body when the endpoint returns one. */
  dataId: string | null;
  /** Unix seconds when the response arrived. */
  fetchedAt: number;
  /** Raw body exactly as received. */
  body: string;
}

export interface EvidenceBundle {
  purpose: string;
  responses: RecordedResponse[];
}

export class CoinGeckoError extends Error {}

export class CoinGecko {
  constructor(
    private readonly apiKey: string,
    private readonly base = "https://pro-api.coingecko.com/api/v3",
    private readonly timeoutMs = 20_000,
  ) {
    if (!apiKey) throw new CoinGeckoError("COINGECKO_API_KEY is not set");
  }

  static headerName(base: string): string {
    return base.includes("pro-api") ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
  }

  async get(endpoint: string): Promise<RecordedResponse> {
    const res = await fetch(this.base + endpoint, {
      headers: { accept: "application/json", [CoinGecko.headerName(this.base)]: this.apiKey },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const body = await res.text();
    const fetchedAt = Math.floor(Date.now() / 1000);
    if (!res.ok) throw new CoinGeckoError(`CoinGecko ${res.status} on ${endpoint}`);
    let dataId: string | null = null;
    try {
      const parsed = JSON.parse(body);
      if (parsed && parsed.data && typeof parsed.data.id === "string") dataId = parsed.data.id;
    } catch {
      throw new CoinGeckoError(`CoinGecko returned non JSON on ${endpoint}`);
    }
    return { endpoint, status: res.status, requestId: res.headers.get("x-request-id"), dataId, fetchedAt, body };
  }

  /** Onchain DEX price for Solana token addresses, with total reserve. */
  tokenPrices(addresses: string[]) {
    return this.get(
      `/onchain/simple/networks/solana/token_price/${addresses.join(",")}?include_total_reserve_in_usd=true`,
    );
  }

  /** Pools for a token, ranked by CoinGecko on volume and liquidity. */
  tokenPools(address: string) {
    return this.get(`/onchain/networks/solana/tokens/${address}/pools?sort=h24_volume_usd_liquidity_desc`);
  }

  /** Token info: mint and freeze authority, honeypot flag, holder distribution, GT score. */
  tokenInfo(address: string) {
    return this.get(`/onchain/networks/solana/tokens/${address}/info`);
  }

  /** Aggregated market price across exchanges. */
  simplePrice(coinIds: string[]) {
    return this.get(
      `/simple/price?ids=${coinIds.join(",")}&vs_currencies=usd&include_last_updated_at=true&precision=full`,
    );
  }

  /** Newest Solana pools. */
  newPools() {
    return this.get(`/onchain/networks/solana/new_pools`);
  }
}

/** Canonical hash of an evidence bundle. Only fields that identify the data are hashed. */
export function hashEvidence(bundle: EvidenceBundle): Buffer {
  const canonical = JSON.stringify(
    bundle.responses.map((r) => [r.endpoint, r.status, r.requestId, r.dataId, r.fetchedAt, r.body]),
  );
  return createHash("sha256").update(canonical).digest();
}
