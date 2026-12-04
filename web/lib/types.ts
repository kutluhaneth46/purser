export interface Policy {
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
export interface Vault {
  address: string;
  owner: string;
  vaultId: string;
  agent: string;
  policy: Policy;
  policyVersion: number;
  policyHash: string;
  policySetAt: string;
  paused: boolean;
  pauseReason: "none" | "owner" | "fillDrift" | "cumulativeDrift";
  spentTodayUsd: string;
  totalSpentUsd: string;
  receiptCount: string;
  allowedCount: string;
  deniedCount: string;
  cumulativeDriftBps: string;
  fillPending: boolean;
}
export interface Receipt {
  address: string;
  index: string;
  agent: string;
  decision: string;
  mint: string;
  amount: string;
  destination: string;
  usdValue: string;
  priceUsd: string;
  quotePriceUsd: string;
  deviationBps: string;
  liquidityUsd: string;
  poolCreatedAt: string;
  observedAt: string;
  sourceHash: string;
  policyVersion: number;
  policyHash: string;
  decidedAt: string;
  slot: string;
  fillStatus: "notTracked" | "pending" | "recorded" | "waived";
  fillAccount: string;
  fillReceived: string;
  fillOutPriceUsd: string;
  fillOutUsd: string;
  fillDriftBps: string;
  fillSourceHash: string;
  fillObservedAt: string;
  fillRecordedAt: string;
}
export interface TokenBalance {
  account: string;
  mint: string;
  amount: string;
  decimals: number;
}
export interface VaultBundle {
  vault: Vault;
  receipts: Receipt[];
  tokens: TokenBalance[];
}
export const DEFAULT_KEY = "11111111111111111111111111111111";
