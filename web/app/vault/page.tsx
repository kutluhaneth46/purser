import type { Metadata } from "next";
import { WalletProvider } from "@/lib/wallet";
import { ConsoleView } from "./view";

export const metadata: Metadata = { title: "Owner console · Purser" };

export default function Page() {
  return (
    <WalletProvider>
      <ConsoleView />
    </WalletProvider>
  );
}
