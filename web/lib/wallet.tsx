"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Buffer } from "buffer";
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import { PUBLIC_RPC } from "./config";

interface Provider {
  publicKey?: PublicKey | null;
  isConnected?: boolean;
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: PublicKey } | void>;
  disconnect: () => Promise<void>;
  signTransaction: (tx: Transaction) => Promise<Transaction>;
}
interface Found {
  name: string;
  icon: string;
  provider: Provider;
}

declare global {
  interface Window {
    phantom?: { solana?: Provider & { isPhantom?: boolean } };
    solflare?: Provider & { isSolflare?: boolean };
    backpack?: Provider;
  }
}

function detect(): Found[] {
  const out: Found[] = [];
  if (typeof window === "undefined") return out;
  if (window.phantom?.solana?.isPhantom) out.push({ name: "Phantom", icon: "👻", provider: window.phantom.solana });
  if (window.solflare?.isSolflare) out.push({ name: "Solflare", icon: "🔆", provider: window.solflare });
  if (window.backpack) out.push({ name: "Backpack", icon: "🎒", provider: window.backpack });
  return out;
}

export const connection = new Connection(PUBLIC_RPC, "confirmed");

interface WalletState {
  wallets: Found[];
  ready: boolean;
  publicKey: string | null;
  walletName: string | null;
  connect: (name: string) => Promise<void>;
  disconnect: () => Promise<void>;
  /** Signs the server built transaction in the wallet, sends it and waits for confirmation. */
  signAndSend: (txBase64: string, onStage?: (s: "sign" | "confirm") => void) => Promise<string>;
}

const Ctx = createContext<WalletState | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallets, setWallets] = useState<Found[]>([]);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState<Found | null>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setWallets(detect());
      setReady(true);
    }, 300);
    return () => clearTimeout(t);
  }, []);

  const connect = useCallback(
    async (name: string) => {
      const w = wallets.find((x) => x.name === name);
      if (!w) return;
      const res = await w.provider.connect();
      const pk = (res && "publicKey" in res ? res.publicKey : w.provider.publicKey) ?? null;
      if (!pk) throw new Error("no public key");
      setActive(w);
      setPublicKey(pk.toString());
    },
    [wallets],
  );

  const disconnect = useCallback(async () => {
    try {
      await active?.provider.disconnect();
    } finally {
      setActive(null);
      setPublicKey(null);
    }
  }, [active]);

  const signAndSend = useCallback(
    async (txBase64: string, onStage?: (s: "sign" | "confirm") => void) => {
      if (!active) throw new Error("not connected");
      const tx = Transaction.from(Buffer.from(txBase64, "base64"));
      onStage?.("sign");
      const signed = await active.provider.signTransaction(tx);
      onStage?.("confirm");
      const sig = await connection.sendRawTransaction(signed.serialize());
      const bh = await connection.getLatestBlockhash("confirmed");
      const res = await connection.confirmTransaction({ signature: sig, ...bh }, "confirmed");
      if (res.value.err) throw new Error(JSON.stringify(res.value.err));
      return sig;
    },
    [active],
  );

  return (
    <Ctx.Provider value={{ wallets, ready, publicKey, walletName: active?.name ?? null, connect, disconnect, signAndSend }}>
      {children}
    </Ctx.Provider>
  );
}

export function useWallet() {
  const c = useContext(Ctx);
  if (!c) throw new Error("WalletProvider missing");
  return c;
}
