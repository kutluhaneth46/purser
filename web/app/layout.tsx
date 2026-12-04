import type { Metadata } from "next";
import { Bricolage_Grotesque, Manrope, JetBrains_Mono } from "next/font/google";
import { I18nProvider } from "@/components/I18n";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--f-display", weight: ["500", "700", "800"] });
const body = Manrope({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--f-body" });
const mono = JetBrains_Mono({ subsets: ["latin", "cyrillic"], variable: "--f-mono" });

export const metadata: Metadata = {
  metadataBase: new URL("https://purser.kutluhaneth.com"),
  title: "Purser, the spending vault your AI agent cannot outrun",
  description:
    "An owner signed spending vault for AI agents on Solana. Live CoinGecko data checks every request and every decision is written onchain as a receipt.",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "Purser", description: "Owner signed spending vault for AI agents on Solana, grounded in CoinGecko data.", url: "https://purser.kutluhaneth.com" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <I18nProvider>
          <div className="sea" aria-hidden="true" />
          <Header />
          <main>{children}</main>
          <Footer />
        </I18nProvider>
      </body>
    </html>
  );
}
