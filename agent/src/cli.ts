#!/usr/bin/env node
import { Connection, PublicKey } from "@solana/web3.js";
import { type ActionResult, PurserAgent, jsonSafe } from "./agent.ts";
import { CoinGecko } from "./coingecko.ts";
import { loadConfig, loadKeypair, readState } from "./config.ts";
import { PurserClient, enumName } from "./purser.ts";
import { setup } from "./setup.ts";
import { SimulatedVenue, type VenueMode } from "./venue.ts";
import { formatUnits, formatUsd } from "./units.ts";
import { verifyEvidence } from "./verify.ts";

const cfg = loadConfig();

function context() {
  const state = readState(cfg);
  const conn = new Connection(cfg.rpcUrl, "confirmed");
  const agentKp = loadKeypair(cfg, "agent");
  const client = new PurserClient(conn, cfg.programId, agentKp);
  const cg = new CoinGecko(cfg.coingeckoKey, cfg.coingeckoBase);
  const venue = new SimulatedVenue(conn, loadKeypair(cfg, "venue"));
  const agent = new PurserAgent(cfg, state, client, cg, agentKp, venue);
  return { state, conn, client, agent, agentKp };
}

export function describe(r: ActionResult): string {
  const lines = [`${r.action}: ${r.decision.toUpperCase()}`];
  if (r.usdValue !== undefined) lines.push(`  value ${formatUsd(r.usdValue)}, quote gap ${r.deviationBps} bps`);
  if (r.receipt) lines.push(`  receipt #${r.index} ${r.receipt}`);
  if (r.fill)
    lines.push(
      `  fill measured onchain: ${formatUsd(r.fill.outUsd)} came back, drift ${r.fill.driftBps} bps` +
        (r.fill.paused ? `, AGENT PAUSED (${r.fill.pauseReason})` : ""),
    );
  for (const n of r.notes) lines.push(`  ${n}`);
  lines.push(`  evidence ${r.evidence}`);
  return lines.join("\n");
}

async function status() {
  const { state, client } = context();
  const v = await client.fetchVault(new PublicKey(state.vault));
  const p = v.policy;
  console.log(`vault ${state.vault} on ${cfg.cluster}`);
  console.log(`owner ${v.owner.toBase58()} agent ${v.agent.toBase58()}`);
  console.log(`policy v${v.policyVersion} hash ${Buffer.from(v.policyHash).toString("hex")}`);
  console.log(
    `  daily cap ${formatUsd(BigInt(p.dailyCapUsd.toString()))}, per tx ${formatUsd(BigInt(p.perTxCapUsd.toString()))}, max quote gap ${p.maxPriceDeviationBps} bps, min liquidity $${p.minLiquidityUsd}, min pool age ${Number(p.minPoolAgeSecs) / 86400} days, max fill drift ${p.maxFillDriftBps} bps, max cumulative ${p.maxCumulativeDriftBps} bps`,
  );
  console.log(`paused ${v.paused} (${enumName(v.pauseReason)}), cumulative drift ${v.cumulativeDriftBps} bps`);
  console.log(`spent today ${formatUsd(BigInt(v.spentTodayUsd.toString()))}, total ${formatUsd(BigInt(v.totalSpentUsd.toString()))}`);
  console.log(`receipts ${v.receiptCount}: ${v.allowedCount} allowed, ${v.deniedCount} denied`);
}

async function receipts() {
  const { state, client } = context();
  for (const { key, data: r } of await client.listReceipts(new PublicKey(state.vault))) {
    const m = Object.values(state.markets).find((x) => x.mint === r.mint.toBase58());
    console.log(
      `#${r.index} ${enumName(r.decision)} ${m ? formatUnits(BigInt(r.amount.toString()), m.decimals) + " " + m.symbol : r.amount} ` +
        `${formatUsd(BigInt(r.usdValue.toString()))} gap ${r.deviationBps} bps liq $${r.liquidityUsd} ` +
        `fill ${enumName(r.fillStatus)}${enumName(r.fillStatus) === "recorded" ? ` drift ${r.fillDriftBps} bps` : ""} ${key.toBase58()}`,
    );
  }
}

async function verify(index: string) {
  const { state, client } = context();
  const key = client.receiptPda(new PublicKey(state.vault), BigInt(index));
  const r = await client.fetchReceipt(key);
  const m = Object.values(state.markets).find((x) => x.mint === r.mint.toBase58());
  if (!m) throw new Error("receipt mint is not a known market");
  const res = verifyEvidence(cfg.evidenceDir, Buffer.from(r.sourceHash).toString("hex"), BigInt(r.priceUsd.toString()), m.reference);
  console.log(`receipt #${index} ${key.toBase58()} ${res.ok ? "VERIFIED" : "NOT VERIFIED"}`);
  for (const c of res.checks) console.log(`  ${c}`);
  if (!res.ok) process.exitCode = 1;
}

/** Runs the full story: allowed payment, cap, good swap, bad quote, fresh token, short fill that pauses, owner resume. */
export async function demo(): Promise<ActionResult[]> {
  const { state, client, agent } = context();
  const owner = loadKeypair(cfg, "owner");
  const steps: [string, () => Promise<ActionResult>][] = [
    ["pay a merchant 12 USDC", () => agent.pay("USDC", "12")],
    ["pay 80 USDC, above the per transaction cap", () => agent.pay("USDC", "80")],
    ["swap 10 USDC to JUP at a fair quote", () => agent.swap("USDC", "JUP", "10", "fair")],
    ["swap 10 USDC to JUP at a quote 4 percent off market", () => agent.swap("USDC", "JUP", "10", "wide")],
  ];
  if (state.markets.FRESH) steps.push(["swap 10 USDC into a token whose pool is brand new", () => agent.swap("USDC", "FRESH", "10", "fair")]);
  steps.push(
    ["swap 20 USDC to JUP at a venue that delivers short", () => agent.swap("USDC", "JUP", "20", "short" as VenueMode)],
    ["pay 5 USDC while paused", () => agent.pay("USDC", "5")],
  );
  const results: ActionResult[] = [];
  for (const [title, run] of steps) {
    console.log(`\n> ${title}`);
    const r = await run();
    console.log(describe(r));
    results.push(r);
  }
  console.log(`\n> owner resumes the agent`);
  await new PurserClient(client.connection, cfg.programId, owner).unpause(owner, new PublicKey(state.vault));
  console.log(`\n> pay 5 USDC after resume`);
  const last = await agent.pay("USDC", "5");
  console.log(describe(last));
  results.push(last);
  return results;
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  switch (cmd) {
    case "setup":
      await setup(cfg);
      break;
    case "status":
      await status();
      break;
    case "receipts":
      await receipts();
      break;
    case "verify":
      await verify(args[0] ?? "0");
      break;
    case "pay":
      console.log(describe(await context().agent.pay(args[0], args[1])));
      break;
    case "swap":
      console.log(describe(await context().agent.swap(args[0], args[1], args[2], (args[3] ?? "fair") as VenueMode)));
      break;
    case "pause":
    case "unpause": {
      const { state, conn } = context();
      const owner = loadKeypair(cfg, "owner");
      const c = new PurserClient(conn, cfg.programId, owner);
      await (cmd === "pause" ? c.pause(owner, new PublicKey(state.vault)) : c.unpause(owner, new PublicKey(state.vault)));
      console.log(`${cmd}d`);
      break;
    }
    case "demo":
      await demo();
      break;
    default:
      console.log("usage: purser <setup|status|receipts|verify N|pay SYMBOL AMOUNT|swap IN OUT AMOUNT [fair|wide|short]|pause|unpause|demo>");
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
export { jsonSafe };
