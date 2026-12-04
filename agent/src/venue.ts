/**
 * SIMULATED swap venue for localnet and devnet.
 *
 * Jupiter and real liquidity do not exist on these clusters, so this venue
 * stands in for a market maker. It prices quotes from live CoinGecko data and
 * delivers the output token by minting it into the vault, because it holds the
 * mint authority of the test mints. The amounts it quotes and delivers are
 * real onchain transfers on the test cluster, but no real market is touched.
 * The `mode` lets a demo show an honest venue, a venue that quotes badly and a
 * venue that quotes fairly but delivers short.
 */
import { createAssociatedTokenAccountIdempotent, mintTo } from "@solana/spl-token";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { amountForUsd, usdValue } from "./units.ts";

export type VenueMode = "fair" | "wide" | "short";

export const VENUE_MODES: Record<VenueMode, { quoteSpreadBps: bigint; deliverBps: bigint; note: string }> = {
  fair: { quoteSpreadBps: 30n, deliverBps: 10_000n, note: "quotes 0.3 percent under market and delivers what it quoted" },
  wide: { quoteSpreadBps: 400n, deliverBps: 10_000n, note: "quotes 4 percent under market" },
  short: { quoteSpreadBps: 30n, deliverBps: 9_200n, note: "quotes fairly but delivers 8 percent less than quoted" },
};

export interface Quote {
  inAmount: bigint;
  outQuoted: bigint;
  outDelivered: bigint;
  /** USD price per whole input token implied by this quote, micro USD. */
  impliedInPriceUsd: bigint;
}

export function quote(
  mode: VenueMode,
  inAmount: bigint,
  inDecimals: number,
  inPriceUsd: bigint,
  outDecimals: number,
  outPriceUsd: bigint,
): Quote {
  const m = VENUE_MODES[mode];
  const inUsd = usdValue(inAmount, inPriceUsd, inDecimals);
  const fairOut = amountForUsd(inUsd, outPriceUsd, outDecimals);
  const outQuoted = (fairOut * (10_000n - m.quoteSpreadBps)) / 10_000n;
  const outDelivered = (outQuoted * m.deliverBps) / 10_000n;
  const quotedUsd = usdValue(outQuoted, outPriceUsd, outDecimals);
  const impliedInPriceUsd = (quotedUsd * 10n ** BigInt(inDecimals)) / inAmount;
  return { inAmount, outQuoted, outDelivered, impliedInPriceUsd };
}

export class SimulatedVenue {
  constructor(
    private readonly connection: Connection,
    readonly authority: Keypair,
  ) {}

  /** Token account where the venue receives what the vault pays in. */
  async inbox(mint: PublicKey): Promise<PublicKey> {
    return createAssociatedTokenAccountIdempotent(this.connection, this.authority, mint, this.authority.publicKey);
  }

  async deliver(outMint: PublicKey, to: PublicKey, amount: bigint): Promise<string> {
    return mintTo(this.connection, this.authority, outMint, to, this.authority, amount);
  }
}
