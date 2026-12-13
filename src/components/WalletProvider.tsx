"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

type Ctx = { address: string; setAddress: (a: string) => void; connect: () => Promise<void>; disconnect: () => void; error: string };
const C = createContext<Ctx>({ address: "", setAddress: () => {}, connect: async () => {}, disconnect: () => {}, error: "" });
export const useWallet = () => useContext(C);

type Prov = { connect: (o?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey?: { toString(): string } } | void>; publicKey?: { toString(): string }; disconnect?: () => Promise<void> };
function provider(): Prov | null {
  const w = window as unknown as Record<string, any>;
  return w.phantom?.solana ?? w.solflare ?? w.backpack ?? (w.solana?.connect ? w.solana : null);
}

/** Read-only Solana wallet connect: we only ever read the public address, never request a signature. */
export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, set] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { try { set(localStorage.getItem("hg:addr") ?? ""); } catch {} }, []);
  const setAddress = useCallback((a: string) => { set(a); try { localStorage.setItem("hg:addr", a); } catch {} }, []);
  const connect = useCallback(async () => {
    setError("");
    const p = provider();
    if (!p) { setError("No Solana wallet found. Install Phantom, Solflare or Backpack, or paste an address."); return; }
    try {
      const r = await p.connect();
      const pk = (r && "publicKey" in r ? r.publicKey : p.publicKey)?.toString();
      if (pk) setAddress(pk);
    } catch { setError("Connection cancelled."); }
  }, [setAddress]);
  const disconnect = useCallback(() => { setAddress(""); provider()?.disconnect?.().catch(() => {}); }, [setAddress]);
  return <C.Provider value={{ address, setAddress, connect, disconnect, error }}>{children}</C.Provider>;
}
