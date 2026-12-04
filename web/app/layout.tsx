import type { Metadata } from "next";
import { Roboto_Slab, Open_Sans, Courier_Prime } from "next/font/google";
import { I18nProvider } from "@/components/I18n";
import { Header } from "@/components/Header";
import { Sidebar } from "@/components/Sidebar";
import { Footer } from "@/components/Footer";
import "./globals.css";

const slab = Roboto_Slab({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--f-slab", weight: ["300", "400", "700"] });
const sans = Open_Sans({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--f-sans" });
const mono = Courier_Prime({ subsets: ["latin", "latin-ext"], variable: "--f-mono", weight: ["400", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://purser.kutluhaneth.com"),
  title: "Purser, the ship's purser for AI agents on Solana",
  description:
    "An owner signed spending vault for AI agents on Solana. Live CoinGecko data checks every request and every decision is written onchain as a receipt.",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "Purser", description: "Owner signed spending vault for AI agents on Solana, grounded in CoinGecko data.", url: "https://purser.kutluhaneth.com" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${slab.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <I18nProvider>
          <div id="wrapper">
            <Sidebar />
            <div id="main">
              <div className="inner">
                <Header />
                <main>{children}</main>
                <Footer />
              </div>
            </div>
          </div>
        </I18nProvider>
      </body>
    </html>
  );
}
