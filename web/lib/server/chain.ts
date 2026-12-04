import "server-only";
import { BN, Program } from "@anchor-lang/core";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { Connection, PublicKey, SystemProgram, Transaction, type TransactionInstruction } from "@solana/web3.js";
import idlJson from "@/lib/purser-idl.json";
import type { Purser } from "@/lib/purser-types";
import { PROGRAM_ID, PUBLIC_RPC } from "@/lib/config";

export const programId = new PublicKey(PROGRAM_ID);
export const connection = () => new Connection(process.env.SOLANA_RPC_URL || PUBLIC_RPC, "confirmed");
const program = () => new Program<Purser>(idlJson as unknown as Purser, { connection: connection() });
const coder = new Program<Purser>(idlJson as unknown as Purser, { connection: new Connection(PUBLIC_RPC) }).coder.accounts;

const hex = (a: number[] | Uint8Array) => Buffer.from(a).toString("hex");
const num = (v: BN | number) => (typeof v === "number" ? v : v.toString());
const enumName = (e: object) => Object.keys(e)[0];
const toKey = (k: PublicKey) => k.toBase58();

export function receiptPda(vault: PublicKey, index: bigint) {
  const i = Buffer.alloc(8);
  i.writeBigUInt64LE(index);
  return PublicKey.findProgramAddressSync([Buffer.from("receipt"), vault.toBuffer(), i], programId)[0];
}

export function vaultPda(owner: PublicKey, vaultId: bigint) {
  const id = Buffer.alloc(8);
  id.writeBigUInt64LE(vaultId);
  return PublicKey.findProgramAddressSync([Buffer.from("vault"), owner.toBuffer(), id], programId)[0];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function plainVault(address: string, v: any) {
  const p = v.policy;
  return {
    address,
    owner: toKey(v.owner),
    vaultId: num(v.vaultId),
    agent: toKey(v.agent),
    policy: {
      dailyCapUsd: num(p.dailyCapUsd),
      perTxCapUsd: num(p.perTxCapUsd),
      maxPriceDeviationBps: p.maxPriceDeviationBps,
      minLiquidityUsd: num(p.minLiquidityUsd),
      minPoolAgeSecs: num(p.minPoolAgeSecs),
      maxSnapshotAgeSecs: num(p.maxSnapshotAgeSecs),
      maxFillDriftBps: p.maxFillDriftBps,
      maxCumulativeDriftBps: p.maxCumulativeDriftBps,
      allowedMints: p.allowedMints.map(toKey),
    },
    policyVersion: v.policyVersion,
    policyHash: hex(v.policyHash),
    policySetAt: num(v.policySetAt),
    paused: v.paused,
    pauseReason: enumName(v.pauseReason),
    spentTodayUsd: num(v.spentTodayUsd),
    totalSpentUsd: num(v.totalSpentUsd),
    receiptCount: num(v.receiptCount),
    allowedCount: num(v.allowedCount),
    deniedCount: num(v.deniedCount),
    cumulativeDriftBps: num(v.cumulativeDriftBps),
    fillPending: v.fillPending,
  };
}

function plainReceipt(address: string, r: any) {
  return {
    address,
    index: num(r.index),
    agent: toKey(r.agent),
    decision: enumName(r.decision),
    mint: toKey(r.mint),
    amount: num(r.amount),
    destination: toKey(r.destination),
    usdValue: num(r.usdValue),
    priceUsd: num(r.priceUsd),
    quotePriceUsd: num(r.quotePriceUsd),
    deviationBps: num(r.deviationBps),
    liquidityUsd: num(r.liquidityUsd),
    poolCreatedAt: num(r.poolCreatedAt),
    observedAt: num(r.observedAt),
    sourceHash: hex(r.sourceHash),
    policyVersion: r.policyVersion,
    policyHash: hex(r.policyHash),
    decidedAt: num(r.decidedAt),
    slot: num(r.slot),
    fillStatus: enumName(r.fillStatus),
    fillAccount: toKey(r.fillAccount),
    fillReceived: num(r.fillReceived),
    fillOutPriceUsd: num(r.fillOutPriceUsd),
    fillOutUsd: num(r.fillOutUsd),
    fillDriftBps: num(r.fillDriftBps),
    fillSourceHash: hex(r.fillSourceHash),
    fillObservedAt: num(r.fillObservedAt),
    fillRecordedAt: num(r.fillRecordedAt),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export type VaultView = ReturnType<typeof plainVault>;
export type ReceiptView = ReturnType<typeof plainReceipt>;

export async function readVault(address: string): Promise<VaultView | null> {
  const key = new PublicKey(address);
  const info = await connection().getAccountInfo(key);
  if (!info || !info.owner.equals(programId)) return null;
  return plainVault(address, coder.decode("vault", info.data));
}

export async function readReceipts(vault: VaultView): Promise<ReceiptView[]> {
  const n = BigInt(vault.receiptCount);
  const keys: PublicKey[] = [];
  for (let i = 0n; i < n; i++) keys.push(receiptPda(new PublicKey(vault.address), i));
  const out: ReceiptView[] = [];
  for (let i = 0; i < keys.length; i += 100) {
    const batch = keys.slice(i, i + 100);
    const infos = await connection().getMultipleAccountsInfo(batch);
    infos.forEach((info, j) => {
      if (info) out.push(plainReceipt(batch[j].toBase58(), coder.decode("receipt", info.data)));
    });
  }
  return out.reverse();
}

export async function vaultsOf(owner: string): Promise<VaultView[]> {
  const disc = (idlJson as { accounts: { name: string; discriminator: number[] }[] }).accounts.find((a) => a.name === "Vault")!.discriminator;
  const accounts = await connection().getProgramAccounts(programId, {
    filters: [{ memcmp: { offset: 0, bytes: bs58(Buffer.from(disc)) } }, { memcmp: { offset: 8, bytes: owner } }],
  });
  return accounts.map((a) => plainVault(a.pubkey.toBase58(), coder.decode("vault", a.account.data)));
}

const bs58 = (b: Buffer) => encode58(b);
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function encode58(bytes: Buffer): string {
  let n = BigInt("0x" + (bytes.toString("hex") || "0"));
  let s = "";
  while (n > 0n) {
    s = ALPHABET[Number(n % 58n)] + s;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    s = "1" + s;
  }
  return s;
}

export async function vaultTokens(vault: string) {
  const res = await connection().getParsedTokenAccountsByOwner(new PublicKey(vault), { programId: TOKEN_PROGRAM_ID });
  return res.value.map((a) => {
    const info = a.account.data.parsed.info;
    return { account: a.pubkey.toBase58(), mint: info.mint as string, amount: info.tokenAmount.amount as string, decimals: info.tokenAmount.decimals as number };
  });
}

export interface PolicyBody {
  dailyCapUsd: string;
  perTxCapUsd: string;
  maxPriceDeviationBps: number;
  minLiquidityUsd: string;
  minPoolAgeSecs: string;
  maxSnapshotAgeSecs: string;
  maxFillDriftBps: number;
  maxCumulativeDriftBps: number;
  allowedMints: string[];
}

const policyArg = (p: PolicyBody) => ({
  dailyCapUsd: new BN(p.dailyCapUsd),
  perTxCapUsd: new BN(p.perTxCapUsd),
  maxPriceDeviationBps: Number(p.maxPriceDeviationBps),
  minLiquidityUsd: new BN(p.minLiquidityUsd),
  minPoolAgeSecs: new BN(p.minPoolAgeSecs),
  maxSnapshotAgeSecs: new BN(p.maxSnapshotAgeSecs),
  maxFillDriftBps: Number(p.maxFillDriftBps),
  maxCumulativeDriftBps: Number(p.maxCumulativeDriftBps),
  allowedMints: p.allowedMints.map((m) => new PublicKey(m)),
});

export type Action =
  | { kind: "initVault"; owner: string; vaultId: string; policy: PolicyBody }
  | { kind: "setPolicy"; owner: string; vault: string; policy: PolicyBody }
  | { kind: "setAgent"; owner: string; vault: string; agent: string }
  | { kind: "pause" | "unpause"; owner: string; vault: string }
  | { kind: "openTokenAccount"; owner: string; vault: string; mint: string }
  | { kind: "withdraw"; owner: string; vault: string; mint: string; amount: string };

/** Builds an unsigned transaction for the owner's wallet to sign. The server never holds a key. */
export async function buildTransaction(a: Action): Promise<{ tx: string; vault: string }> {
  const owner = new PublicKey(a.owner);
  const p = program();
  const ixs: TransactionInstruction[] = [];
  let vault: PublicKey;
  switch (a.kind) {
    case "initVault":
      vault = vaultPda(owner, BigInt(a.vaultId));
      ixs.push(
        await p.methods
          .initVault(new BN(a.vaultId), policyArg(a.policy))
          .accountsPartial({ owner, vault, systemProgram: SystemProgram.programId })
          .instruction(),
      );
      break;
    case "setPolicy":
      vault = new PublicKey(a.vault);
      ixs.push(await p.methods.setPolicy(policyArg(a.policy)).accountsPartial({ owner, vault }).instruction());
      break;
    case "setAgent":
      vault = new PublicKey(a.vault);
      ixs.push(await p.methods.setAgent(new PublicKey(a.agent)).accountsPartial({ owner, vault }).instruction());
      break;
    case "pause":
    case "unpause":
      vault = new PublicKey(a.vault);
      ixs.push(await (a.kind === "pause" ? p.methods.pause() : p.methods.unpause()).accountsPartial({ owner, vault }).instruction());
      break;
    case "openTokenAccount": {
      vault = new PublicKey(a.vault);
      const mint = new PublicKey(a.mint);
      ixs.push(
        await p.methods
          .openTokenAccount()
          .accountsPartial({
            payer: owner,
            vault,
            mint,
            vaultToken: getAssociatedTokenAddressSync(mint, vault, true),
            tokenProgram: TOKEN_PROGRAM_ID,
            associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .instruction(),
      );
      break;
    }
    case "withdraw": {
      vault = new PublicKey(a.vault);
      const mint = new PublicKey(a.mint);
      const destination = getAssociatedTokenAddressSync(mint, owner);
      ixs.push(createAssociatedTokenAccountIdempotentInstruction(owner, destination, owner, mint));
      ixs.push(
        await p.methods
          .withdraw(new BN(a.amount))
          .accountsPartial({
            owner,
            vault,
            mint,
            vaultToken: getAssociatedTokenAddressSync(mint, vault, true),
            destination,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .instruction(),
      );
      break;
    }
  }
  const tx = new Transaction().add(...ixs);
  tx.feePayer = owner;
  tx.recentBlockhash = (await connection().getLatestBlockhash("confirmed")).blockhash;
  return { tx: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"), vault: vault.toBase58() };
}
