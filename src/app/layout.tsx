import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fredoka";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import "./fx.css";
import Backdrop from "@/components/Backdrop";
import Footer from "@/components/Brand";
import { ToastProvider } from "@/components/fx/Fx";
import { WalletProvider } from "@/components/WalletProvider";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "HeyGecko: your Solana gecko analyst",
  description: "Full token analysis, wallet recaps, roasts and daily Solana updates, grounded in CoinGecko API data.",
};
export const viewport: Viewport = { themeColor: "#02110f", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Backdrop />
        <ToastProvider>
          <WalletProvider>
            <Header />
            <main>{children}</main>
            <Footer />
            <BottomNav />
          </WalletProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
