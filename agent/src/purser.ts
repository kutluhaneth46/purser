/** Typed client for the Purser program. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AnchorProvider, BN, Program, Wallet } from "@anchor-lang/core";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Connection, Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import type { Purser } from "./purser-types.ts";

export const DECISIONS = [
  "allowed",
  "deniedPaused",
  "deniedMintNotAllowed",
  "deniedStaleSnapshot",
  "deniedBadPrice",
  "deniedPriceDeviation",
  "deniedThinLiquidity",
  "deniedYoungPool",
  "deniedPerTxCap",
  "deniedDailyCap",
  "deniedInsufficientBalance",
  "deniedFillPending",
] as const;
export type DecisionName = (typeof DECISIONS)[number];

export interface PolicyInput {
  dailyCapUsd: bigint;
  perTxCapUsd: bigint;
  maxPriceDeviationBps: number;
  minLiquidityUsd: bigint;
  minPoolAgeSecs: number;
  maxSnapshotAgeSecs: number;
  maxFillDriftBps: number;
  maxCumulativeDriftBps: number;
  allowedMints: PublicKey[];
}

export interface SnapshotInput {
  priceUsd: bigint;
  quotePriceUsd: bigint;
  liquidityUsd: bigint;
  poolCreatedAt: number;
  observedAt: number;
  sourceHash: Buffer;
}

const bn = (v: bigint | number) => new BN(v.toString());

export function enumName(e: Record<string, unknown>): string {
  return Object.keys(e)[0];
}

export class PurserClient {
  readonly program: Program<Purser>;

  constructor(
    readonly connection: Connection,
    readonly programId: PublicKey,
    payer: Keypair,
  ) {
    const idlPath = resolve(import.meta.dirname, "../../idl/purser.json");
    const idl = JSON.parse(readFileSync(idlPath, "utf8"));
    idl.address = programId.toBase58();
    const provider = new AnchorProvider(connection, new Wallet(payer), { commitment: "confirmed" });
    this.program = new Program<Purser>(idl, provider);
  }

  vaultPda(owner: PublicKey, vaultId: bigint): PublicKey {
    const id = Buffer.alloc(8);
    id.writeBigUInt64LE(vaultId);
    return PublicKey.findProgramAddressSync([Buffer.from("vault"), owner.toBuffer(), id], this.programId)[0];
  }

  receiptPda(vault: PublicKey, index: bigint): PublicKey {
    const i = Buffer.alloc(8);
    i.writeBigUInt64LE(index);
    return PublicKey.findProgramAddressSync([Buffer.from("receipt"), vault.toBuffer(), i], this.programId)[0];
  }

  vaultTokenAccount(vault: PublicKey, mint: PublicKey): PublicKey {
    return getAssociatedTokenAddressSync(mint, vault, true);
  }

  private policyArg(p: PolicyInput) {
    return {
      dailyCapUsd: bn(p.dailyCapUsd),
      perTxCapUsd: bn(p.perTxCapUsd),
      maxPriceDeviationBps: p.maxPriceDeviationBps,
      minLiquidityUsd: bn(p.minLiquidityUsd),
      minPoolAgeSecs: bn(p.minPoolAgeSecs),
      maxSnapshotAgeSecs: bn(p.maxSnapshotAgeSecs),
      maxFillDriftBps: p.maxFillDriftBps,
      maxCumulativeDriftBps: p.maxCumulativeDriftBps,
      allowedMints: p.allowedMints,
    };
  }

  async initVault(owner: Keypair, vaultId: bigint, policy: PolicyInput): Promise<string> {
    return this.program.methods
      .initVault(bn(vaultId), this.policyArg(policy))
      .accountsPartial({ owner: owner.publicKey, vault: this.vaultPda(owner.publicKey, vaultId), systemProgram: SystemProgram.programId })
      .signers([owner])
      .rpc();
  }

  async setPolicy(owner: Keypair, vault: PublicKey, policy: PolicyInput) {
    return this.program.methods.setPolicy(this.policyArg(policy)).accountsPartial({ owner: owner.publicKey, vault }).signers([owner]).rpc();
  }

  async setAgent(owner: Keypair, vault: PublicKey, agent: PublicKey) {
    return this.program.methods.setAgent(agent).accountsPartial({ owner: owner.publicKey, vault }).signers([owner]).rpc();
  }

  async pause(owner: Keypair, vault: PublicKey) {
    return this.program.methods.pause().accountsPartial({ owner: owner.publicKey, vault }).signers([owner]).rpc();
  }

  async unpause(owner: Keypair, vault: PublicKey) {
    return this.program.methods.unpause().accountsPartial({ owner: owner.publicKey, vault }).signers([owner]).rpc();
  }

  async openTokenAccount(payer: Keypair, vault: PublicKey, mint: PublicKey): Promise<PublicKey> {
    const vaultToken = this.vaultTokenAccount(vault, mint);
    await this.program.methods
      .openTokenAccount()
      .accountsPartial({
        payer: payer.publicKey,
        vault,
        mint,
        vaultToken,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([payer])
      .rpc();
    return vaultToken;
  }

  async spend(args: {
    agent: Keypair;
    vault: PublicKey;
    mint: PublicKey;
    destination: PublicKey;
    fillAccount: PublicKey | null;
    amount: bigint;
    snapshot: SnapshotInput;
  }): Promise<{ signature: string; receipt: PublicKey; index: bigint }> {
    const v = await this.fetchVault(args.vault);
    const index = BigInt(v.receiptCount.toString());
    const receipt = this.receiptPda(args.vault, index);
    const signature = await this.program.methods
      .spend(bn(args.amount), {
        priceUsd: bn(args.snapshot.priceUsd),
        quotePriceUsd: bn(args.snapshot.quotePriceUsd),
        liquidityUsd: bn(args.snapshot.liquidityUsd),
        poolCreatedAt: bn(args.snapshot.poolCreatedAt),
        observedAt: bn(args.snapshot.observedAt),
        sourceHash: Array.from(args.snapshot.sourceHash),
      })
      .accountsPartial({
        agent: args.agent.publicKey,
        vault: args.vault,
        mint: args.mint,
        vaultToken: this.vaultTokenAccount(args.vault, args.mint),
        destination: args.destination,
        receipt,
        fillAccount: args.fillAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([args.agent])
      .rpc();
    return { signature, receipt, index };
  }

  async recordFill(args: {
    reporter: Keypair;
    vault: PublicKey;
    receipt: PublicKey;
    fillAccount: PublicKey;
    outMint: PublicKey;
    outPriceUsd: bigint;
    observedAt: number;
    sourceHash: Buffer;
  }): Promise<string> {
    return this.program.methods
      .recordFill({ outPriceUsd: bn(args.outPriceUsd), observedAt: bn(args.observedAt), sourceHash: Array.from(args.sourceHash) })
      .accountsPartial({
        reporter: args.reporter.publicKey,
        vault: args.vault,
        receipt: args.receipt,
        fillAccount: args.fillAccount,
        outMint: args.outMint,
      })
      .signers([args.reporter])
      .rpc();
  }

  fetchVault(vault: PublicKey) {
    return this.program.account.vault.fetch(vault);
  }

  fetchReceipt(receipt: PublicKey) {
    return this.program.account.receipt.fetch(receipt);
  }

  async listReceipts(vault: PublicKey) {
    const v = await this.fetchVault(vault);
    const n = BigInt(v.receiptCount.toString());
    const out = [];
    for (let i = 0n; i < n; i++) {
      const key = this.receiptPda(vault, i);
      out.push({ key, data: await this.fetchReceipt(key) });
    }
    return out;
  }
}
