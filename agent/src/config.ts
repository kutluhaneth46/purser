import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Keypair, PublicKey } from "@solana/web3.js";

export type Cluster = "localnet" | "devnet";

export interface Config {
  cluster: Cluster;
  rpcUrl: string;
  programId: PublicKey;
  secretsDir: string;
  stateFile: string;
  evidenceDir: string;
  coingeckoKey: string;
  coingeckoBase: string;
  /** Agent refuses tokens whose top 10 holders own more than this percent. */
  maxTop10Pct: number;
}

const DEFAULT_RPC: Record<Cluster, string> = {
  localnet: "http://127.0.0.1:8899",
  devnet: "https://api.devnet.solana.com",
};

export function loadConfig(): Config {
  const cluster = (process.env.CLUSTER ?? "localnet") as Cluster;
  if (cluster !== "localnet" && cluster !== "devnet") throw new Error(`CLUSTER must be localnet or devnet`);
  const root = resolve(import.meta.dirname, "..");
  return {
    cluster,
    rpcUrl: process.env.SOLANA_RPC_URL || DEFAULT_RPC[cluster],
    programId: new PublicKey(process.env.PURSER_PROGRAM_ID ?? "6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP"),
    secretsDir: resolve(root, process.env.SECRETS_DIR ?? "secrets"),
    stateFile: resolve(root, process.env.STATE_FILE ?? `state/${cluster}.json`),
    evidenceDir: resolve(root, process.env.EVIDENCE_DIR ?? "evidence"),
    coingeckoKey: process.env.COINGECKO_API_KEY ?? "",
    coingeckoBase: process.env.COINGECKO_API_BASE ?? "https://pro-api.coingecko.com/api/v3",
    maxTop10Pct: Number(process.env.MAX_TOP10_PCT ?? 85),
  };
}

/** Loads a keypair from the secrets folder, creating it with owner only permissions when allowed. */
export function loadKeypair(cfg: Config, name: string, create = false): Keypair {
  const path = resolve(cfg.secretsDir, `${name}.json`);
  if (!existsSync(path)) {
    if (!create) throw new Error(`missing keypair ${name}.json in the secrets folder`);
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const kp = Keypair.generate();
    writeFileSync(path, JSON.stringify(Array.from(kp.secretKey)), { mode: 0o600 });
    return kp;
  }
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, "utf8"))));
}

export interface MarketEntry {
  symbol: string;
  /** Mint on the cluster the vault runs on. */
  mint: string;
  /** Mainnet Solana mint whose CoinGecko data prices this market. */
  reference: string;
  coingeckoId: string | null;
  decimals: number;
  vaultAccount: string;
}

export interface DeploymentState {
  cluster: Cluster;
  vault: string;
  vaultId: string;
  owner: string;
  agent: string;
  venue: string;
  merchant: string;
  merchantAccount: string;
  markets: Record<string, MarketEntry>;
}

export function readState(cfg: Config): DeploymentState {
  if (!existsSync(cfg.stateFile)) throw new Error(`no deployment state at ${cfg.stateFile}, run setup first`);
  return JSON.parse(readFileSync(cfg.stateFile, "utf8"));
}

export function writeState(cfg: Config, state: DeploymentState) {
  mkdirSync(dirname(cfg.stateFile), { recursive: true });
  writeFileSync(cfg.stateFile, JSON.stringify(state, null, 2));
}
