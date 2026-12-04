/**
 * The Purser agent. It never holds the funds. It reads CoinGecko, builds a
 * market snapshot, hashes the raw responses, asks the vault to spend and, for
 * swaps, records the fill so the vault can measure what really came back.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Keypair, PublicKey } from "@solana/web3.js";
import { CoinGecko, type EvidenceBundle, type RecordedResponse, hashEvidence } from "./coingecko.ts";
import type { Config, DeploymentState, MarketEntry } from "./config.ts";
import { parseReferencePool, parseSimplePrice, parseTokenPrice, parseTokenRisk, riskFlags } from "./market.ts";
import { type PurserClient, type SnapshotInput, enumName } from "./purser.ts";
import { SimulatedVenue, VENUE_MODES, type VenueMode, quote } from "./venue.ts";
import { decimalToUnits } from "./units.ts";

export interface ActionResult {
  action: string;
  decision: string;
  receipt?: string;
  index?: bigint;
  signature?: string;
  usdValue?: bigint;
  deviationBps?: bigint;
  evidence: string;
  notes: string[];
  fill?: { signature: string; received: bigint; outUsd: bigint; driftBps: bigint; paused: boolean; pauseReason: string };
}

export class PurserAgent {
  readonly vault: PublicKey;

  constructor(
    private readonly cfg: Config,
    private readonly state: DeploymentState,
    private readonly client: PurserClient,
    private readonly cg: CoinGecko,
    private readonly agent: Keypair,
    private readonly venue: SimulatedVenue | null,
  ) {
    this.vault = new PublicKey(state.vault);
  }

  market(symbol: string): MarketEntry {
    const m = this.state.markets[symbol.toUpperCase()];
    if (!m) throw new Error(`unknown market ${symbol}, known: ${Object.keys(this.state.markets).join(", ")}`);
    return m;
  }

  private saveEvidence(bundle: EvidenceBundle, derived: Record<string, unknown>): { hash: Buffer; path: string } {
    const hash = hashEvidence(bundle);
    mkdirSync(this.cfg.evidenceDir, { recursive: true });
    const path = resolve(this.cfg.evidenceDir, `${hash.toString("hex")}.json`);
    writeFileSync(path, JSON.stringify({ hash: hash.toString("hex"), derived: jsonSafe(derived), ...bundle }, null, 2));
    return { hash, path };
  }

  /** Pays a merchant from the vault. Reference price is the onchain DEX price, cross checked against the aggregated market price. */
  async pay(symbol: string, amountUi: string, destination?: PublicKey): Promise<ActionResult> {
    const m = this.market(symbol);
    const amount = decimalToUnits(amountUi, m.decimals);
    const to = destination ?? new PublicKey(this.state.merchantAccount);
    const responses: RecordedResponse[] = [
      await this.cg.tokenPrices([m.reference]),
      await this.cg.tokenPools(m.reference),
      await this.cg.tokenInfo(m.reference),
    ];
    if (m.coingeckoId) responses.push(await this.cg.simplePrice([m.coingeckoId]));
    const price = parseTokenPrice(responses[0], m.reference);
    const pool = parseReferencePool(responses[1]);
    const risk = parseTokenRisk(responses[2]);
    const cross = m.coingeckoId ? parseSimplePrice(responses[3], m.coingeckoId) : price;
    const snapshot: SnapshotInput = {
      priceUsd: price,
      quotePriceUsd: cross,
      liquidityUsd: pool.liquidityUsd,
      poolCreatedAt: pool.createdAt,
      observedAt: Math.min(...responses.map((r) => r.fetchedAt)),
      sourceHash: Buffer.alloc(32),
    };
    const derived = { action: "pay", market: m, amount, snapshot: { ...snapshot, sourceHash: undefined }, pool, risk };
    return this.submit(`pay ${amountUi} ${m.symbol}`, m, amount, to, null, responses, snapshot, derived, riskFlags(risk, this.cfg.maxTop10Pct, false));
  }

  /** Swaps through the simulated venue. The snapshot describes the market being bought into. */
  async swap(inSymbol: string, outSymbol: string, amountUi: string, mode: VenueMode = "fair"): Promise<ActionResult> {
    if (!this.venue) throw new Error("no venue configured");
    const mi = this.market(inSymbol);
    const mo = this.market(outSymbol);
    const amount = decimalToUnits(amountUi, mi.decimals);
    const responses: RecordedResponse[] = [
      await this.cg.tokenPrices([mi.reference, mo.reference]),
      await this.cg.tokenPools(mo.reference),
      await this.cg.tokenInfo(mo.reference),
    ];
    const inPrice = parseTokenPrice(responses[0], mi.reference);
    const outPrice = parseTokenPrice(responses[0], mo.reference);
    if (outPrice < 1_000n) throw new Error(`${mo.symbol} trades under $0.001, below the micro USD precision the vault needs to measure a fill`);
    const pool = parseReferencePool(responses[1]);
    const risk = parseTokenRisk(responses[2]);
    const q = quote(mode, amount, mi.decimals, inPrice, mo.decimals, outPrice);
    const snapshot: SnapshotInput = {
      priceUsd: inPrice,
      quotePriceUsd: q.impliedInPriceUsd,
      liquidityUsd: pool.liquidityUsd,
      poolCreatedAt: pool.createdAt,
      observedAt: Math.min(...responses.map((r) => r.fetchedAt)),
      sourceHash: Buffer.alloc(32),
    };
    const derived = {
      action: "swap",
      in: mi,
      out: mo,
      amount,
      outPriceUsd: outPrice,
      venue: { simulated: true, mode, behaviour: VENUE_MODES[mode].note, ...q },
      snapshot: { ...snapshot, sourceHash: undefined },
      pool,
      risk,
    };
    const inbox = await this.venue.inbox(new PublicKey(mi.mint));
    const res = await this.submit(
      `swap ${amountUi} ${mi.symbol} to ${mo.symbol} via simulated venue (${mode})`,
      mi,
      amount,
      inbox,
      new PublicKey(mo.vaultAccount),
      responses,
      snapshot,
      derived,
      riskFlags(risk, this.cfg.maxTop10Pct),
    );
    if (res.decision !== "allowed" || !res.receipt) return res;

    await this.venue.deliver(new PublicKey(mo.mint), new PublicKey(mo.vaultAccount), q.outDelivered);
    res.notes.push(`simulated venue delivered ${q.outDelivered} base units of ${mo.symbol}, quoted ${q.outQuoted}`);

    const after = await this.cg.tokenPrices([mo.reference]);
    const afterPrice = parseTokenPrice(after, mo.reference);
    const ev = this.saveEvidence({ purpose: `fill for receipt ${res.index}`, responses: [after] }, { outPriceUsd: afterPrice, receipt: res.receipt });
    const sig = await this.client.recordFill({
      reporter: this.agent,
      vault: this.vault,
      receipt: new PublicKey(res.receipt),
      fillAccount: new PublicKey(mo.vaultAccount),
      outMint: new PublicKey(mo.mint),
      outPriceUsd: afterPrice,
      observedAt: after.fetchedAt,
      sourceHash: ev.hash,
    });
    const r = await this.client.fetchReceipt(new PublicKey(res.receipt));
    const v = await this.client.fetchVault(this.vault);
    res.fill = {
      signature: sig,
      received: BigInt(r.fillReceived.toString()),
      outUsd: BigInt(r.fillOutUsd.toString()),
      driftBps: BigInt(r.fillDriftBps.toString()),
      paused: v.paused,
      pauseReason: enumName(v.pauseReason),
    };
    return res;
  }

  private async submit(
    action: string,
    m: MarketEntry,
    amount: bigint,
    destination: PublicKey,
    fillAccount: PublicKey | null,
    responses: RecordedResponse[],
    snapshot: SnapshotInput,
    derived: Record<string, unknown>,
    flags: string[],
  ): Promise<ActionResult> {
    const bundle: EvidenceBundle = { purpose: action, responses };
    if (flags.length > 0) {
      const ev = this.saveEvidence(bundle, { ...derived, refusedByAgent: flags });
      return { action, decision: "refusedByAgent", evidence: ev.path, notes: flags };
    }
    const ev = this.saveEvidence(bundle, derived);
    snapshot.sourceHash = ev.hash;
    const out = await this.client.spend({
      agent: this.agent,
      vault: this.vault,
      mint: new PublicKey(m.mint),
      destination,
      fillAccount,
      amount,
      snapshot,
    });
    const r = await this.client.fetchReceipt(out.receipt);
    return {
      action,
      decision: enumName(r.decision),
      receipt: out.receipt.toBase58(),
      index: out.index,
      signature: out.signature,
      usdValue: BigInt(r.usdValue.toString()),
      deviationBps: BigInt(r.deviationBps.toString()),
      evidence: ev.path,
      notes: [],
    };
  }
}

export function jsonSafe(v: unknown): unknown {
  return JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x)));
}
