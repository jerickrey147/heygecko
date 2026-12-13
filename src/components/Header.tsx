"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Flame, Search, TrendingUp, Tv, Wallet } from "lucide-react";
import { useWallet } from "./WalletProvider";
import { IconSwap, MorphMenu, Swap, useToast } from "./fx/Fx";
import { short } from "@/lib/util";

const TOOLS = [
  { href: "/roast", label: "Roast My Wallet", icon: <Flame size={18} /> },
  { href: "/update", label: "Today’s Update", icon: <Tv size={18} /> },
  { href: "/recap", label: "Wallet Recap", icon: <TrendingUp size={18} /> },
  { href: "/analysis", label: "Gecko Analysis", icon: <Search size={18} /> },
];

export default function Header() {
  const path = usePathname();
  const { wallet, connect, disconnect } = useWallet();
  const toast = useToast();
  const prev = useRef<string | null>(null);
  useEffect(() => {
    if (prev.current !== null && prev.current !== wallet) wallet ? toast("success", `Wallet ${short(wallet)} ready`) : toast("info", "Wallet disconnected");
    prev.current = wallet;
  }, [wallet]); // eslint-disable-line
  return (
    <header className="hdr">
      <Link href="/"><img src="/brand/logo.webp" alt="HeyGecko" className="logo" /></Link>
      <nav>
        <Link href="/" className={path === "/" ? "on" : ""}>Home</Link>
        <MorphMenu label="Tools" items={TOOLS} path={path} />
      </nav>
      <button className="btn ghost" onClick={wallet ? disconnect : connect} title={wallet ? "Disconnect" : "Read-only connect"}>
        <IconSwap on={!!wallet} a={<Wallet size={18} />} b={<Check size={18} strokeWidth={3} />} />
        <Swap text={wallet ? short(wallet) : "Connect Wallet"} />
      </button>
    </header>
  );
}
