export const PROGRAM_ID = "6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP";
export const DEMO_VAULT = "HTuT6eycgcuJDf82EZC9LNmYtZnLcvAgnGJBKELXNhsA";
export const CLUSTER = "devnet";
export const PUBLIC_RPC = "https://api.devnet.solana.com";
export const REPO = "https://github.com/kutluhaneth46/purser";
export const DEMO_VIDEO = "https://youtu.be/mAsOrua3dY0";
export const LINKS = {
  x: "https://x.com/kutluhaneth",
  telegram: "https://t.me/kutluhaneth",
  github: "https://github.com/kutluhaneth46",
  site: "https://kutluhaneth.com",
};
export const COINGECKO_API = "https://www.coingecko.com/en/api";
export const explorer = (kind: "address" | "tx", id: string) => `https://explorer.solana.com/${kind}/${id}?cluster=devnet`;
export const short = (s: string, n = 4) => (s.length > 2 * n + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s);

/** Mainnet tokens the demo test mints mirror, so a receipt can show what it was priced on. */
export const DEMO_MINTS: Record<string, { symbol: string; decimals: number; mirrors: string }> = {
  C5v7s3AU4oN9Pq8ZFsWaaRHijqMF424EZ7esUnbNuTJ5: { symbol: "USDC", decimals: 6, mirrors: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" },
  "8ngwDTbWU2M3WWFJNbTmYLNsZVd2Dfxh3pwRiE8vRnzS": { symbol: "JUP", decimals: 6, mirrors: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
};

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
export type Decision = (typeof DECISIONS)[number];
