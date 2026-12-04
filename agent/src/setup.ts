/**
 * Creates a fresh demo deployment on localnet or devnet: keys, test mints that
 * mirror real Solana tokens, a vault with a signed policy, the agent key and a
 * funded USDC balance.
 */
import { createAssociatedTokenAccountIdempotent, createMint, mintTo } from "@solana/spl-token";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { CoinGecko } from "./coingecko.ts";
import { type Config, type DeploymentState, type MarketEntry, loadKeypair, writeState } from "./config.ts";
import { parseReferencePool, parseTokenRisk } from "./market.ts";
import { type PolicyInput, PurserClient } from "./purser.ts";

export const USDC_MAINNET = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const JUP_MAINNET = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const USD = 1_000_000n;

export function demoPolicy(mints: PublicKey[]): PolicyInput {
  return {
    dailyCapUsd: 200n * USD,
    perTxCapUsd: 50n * USD,
    maxPriceDeviationBps: 150,
    minLiquidityUsd: 100_000n,
    minPoolAgeSecs: 7 * 86_400,
    maxSnapshotAgeSecs: 120,
    maxFillDriftBps: 300,
    maxCumulativeDriftBps: 600,
    allowedMints: mints,
  };
}

async function ensureSol(cfg: Config, conn: Connection, funder: Keypair | null, who: PublicKey, sol: number) {
  const have = await conn.getBalance(who);
  if (have >= sol * LAMPORTS_PER_SOL * 0.5) return;
  if (cfg.cluster === "localnet") {
    const sig = await conn.requestAirdrop(who, sol * LAMPORTS_PER_SOL);
    await conn.confirmTransaction(sig, "confirmed");
    return;
  }
  if (!funder) throw new Error("devnet setup needs a funded FUNDER keypair");
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: who, lamports: Math.round(sol * LAMPORTS_PER_SOL) }));
  await sendAndConfirmTransaction(conn, tx, [funder], { commitment: "confirmed" });
}

/** Finds a real, very new Solana token with clean authorities to show the liquidity and pool age rules. */
async function findFreshToken(cg: CoinGecko): Promise<{ address: string; symbol: string; decimals: number } | null> {
  const r = await cg.newPools();
  const pools: any[] = JSON.parse(r.body)?.data ?? [];
  const skip = new Set([USDC_MAINNET, "So11111111111111111111111111111111111111112"]);
  for (const p of pools.slice(0, 8)) {
    const id: string = p.relationships?.base_token?.data?.id ?? "";
    const address = id.replace(/^solana_/, "");
    if (!address || skip.has(address)) continue;
    // Prices live onchain in micro USD per whole token, so a token priced under
    // a tenth of a cent cannot be valued precisely enough to measure a fill.
    if (!(Number(p.attributes?.base_token_price_usd ?? 0) >= 0.001)) continue;
    const info = await cg.tokenInfo(address);
    const risk = parseTokenRisk(info);
    if (risk.mintAuthority !== "no" || risk.freezeAuthority !== "no" || risk.isHoneypot === "yes") continue;
    const a = JSON.parse(info.body).data.attributes;
    try {
      parseReferencePool(await cg.tokenPools(address));
    } catch {
      continue;
    }
    return { address, symbol: "FRESH", decimals: Number(a.decimals ?? 6) };
  }
  return null;
}

export async function setup(cfg: Config, log: (s: string) => void = console.log): Promise<DeploymentState> {
  const conn = new Connection(cfg.rpcUrl, "confirmed");
  const local = cfg.cluster === "localnet";
  const owner = loadKeypair(cfg, "owner", local);
  const agent = loadKeypair(cfg, "agent", local);
  const venue = loadKeypair(cfg, "venue", true);
  const merchant = loadKeypair(cfg, "merchant", true);
  const funder = local ? null : loadKeypair(cfg, process.env.FUNDER ?? "deployer");
  const cg = new CoinGecko(cfg.coingeckoKey, cfg.coingeckoBase);

  log(`cluster ${cfg.cluster} at ${cfg.rpcUrl}`);
  await ensureSol(cfg, conn, funder, owner.publicKey, local ? 10 : 0.3);
  await ensureSol(cfg, conn, funder, agent.publicKey, local ? 10 : 0.3);
  await ensureSol(cfg, conn, funder, venue.publicKey, local ? 10 : 0.1);

  const fresh = await findFreshToken(cg);
  log(fresh ? `fresh market mirrors ${fresh.address}` : "no clean fresh token found, skipping FRESH market");

  const specs: { symbol: string; reference: string; coingeckoId: string | null; decimals: number; authority: Keypair }[] = [
    { symbol: "USDC", reference: USDC_MAINNET, coingeckoId: "usd-coin", decimals: 6, authority: owner },
    { symbol: "JUP", reference: JUP_MAINNET, coingeckoId: "jupiter-exchange-solana", decimals: 6, authority: venue },
  ];
  if (fresh) specs.push({ symbol: "FRESH", reference: fresh.address, coingeckoId: null, decimals: fresh.decimals, authority: venue });

  const mints: Record<string, PublicKey> = {};
  for (const s of specs) {
    mints[s.symbol] = await createMint(conn, owner, s.authority.publicKey, null, s.decimals);
    log(`test mint ${s.symbol} ${mints[s.symbol].toBase58()} mirrors ${s.reference}`);
  }

  const client = new PurserClient(conn, cfg.programId, owner);
  const vaultId = BigInt(Date.now());
  const vault = client.vaultPda(owner.publicKey, vaultId);
  await client.initVault(owner, vaultId, demoPolicy(Object.values(mints)));
  await client.setAgent(owner, vault, agent.publicKey);
  log(`vault ${vault.toBase58()} with policy v1, agent ${agent.publicKey.toBase58()}`);

  const markets: Record<string, MarketEntry> = {};
  for (const s of specs) {
    const vaultAccount = await client.openTokenAccount(owner, vault, mints[s.symbol]);
    markets[s.symbol] = {
      symbol: s.symbol,
      mint: mints[s.symbol].toBase58(),
      reference: s.reference,
      coingeckoId: s.coingeckoId,
      decimals: s.decimals,
      vaultAccount: vaultAccount.toBase58(),
    };
  }
  await mintTo(conn, owner, mints.USDC, new PublicKey(markets.USDC.vaultAccount), owner, 500n * USD);
  const merchantAccount = await createAssociatedTokenAccountIdempotent(conn, owner, mints.USDC, merchant.publicKey);
  log(`vault funded with 500 test USDC, merchant account ${merchantAccount.toBase58()}`);

  const state: DeploymentState = {
    cluster: cfg.cluster,
    vault: vault.toBase58(),
    vaultId: vaultId.toString(),
    owner: owner.publicKey.toBase58(),
    agent: agent.publicKey.toBase58(),
    venue: venue.publicKey.toBase58(),
    merchant: merchant.publicKey.toBase58(),
    merchantAccount: merchantAccount.toBase58(),
    markets,
  };
  writeState(cfg, state);
  return state;
}
