"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Key = { toString(): string } | null | undefined;
type Prov = {
  connect: (o?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey?: Key } | boolean | void>;
  publicKey?: Key;
  disconnect?: () => Promise<void>;
  signAndSendTransaction?: (tx: unknown) => Promise<{ signature?: string } | string>;
  on?: (event: "accountChanged", fn: (k: Key) => void) => void;
  off?: (event: "accountChanged", fn: (k: Key) => void) => void;
};
type Found = { name: string; p: Prov };
/** `address` is whatever was last looked up (it can be pasted). `wallet` is only set by a real wallet connection. */
type Ctx = { address: string; wallet: string; setAddress: (a: string) => void; connect: () => void; disconnect: () => void; signAndSend: (base64: string) => Promise<string> };
const C = createContext<Ctx>({ address: "", wallet: "", setAddress: () => {}, connect: () => {}, disconnect: () => {}, signAndSend: async () => "" });
export const useWallet = () => useContext(C);

function installed(): Found[] {
  const w = window as unknown as Record<string, any>;
  const list = [{ name: "Phantom", p: w.phantom?.solana }, { name: "Solflare", p: w.solflare }, { name: "Backpack", p: w.backpack }].filter((x) => x.p?.connect) as Found[];
  return list.length || !w.solana?.connect ? list : [{ name: "Solana wallet", p: w.solana }];
}
const keyOf = (r: unknown, p: Prov) => ((r as { publicKey?: Key } | null)?.publicKey ?? p.publicKey)?.toString() ?? "";
const read = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const save = (k: string, v: string) => { try { if (v && read("hg:remember") !== "0") localStorage.setItem(k, v); else localStorage.removeItem(k); } catch {} };

/** Solana wallet connect. Connecting reads the public address only; a signature is requested just for "Record on Solana". */
export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddr] = useState("");
  const [wallet, setKey] = useState("");
  const [active, setActive] = useState<Found | null>(null);
  const [choices, setChoices] = useState<Found[]>([]);
  const [note, setNote] = useState("");
  const attempt = useRef(0);
  const pending = useRef(false);

  const setAddress = useCallback((a: string) => { setAddr(a); save("hg:addr", a); }, []);
  const adopt = useCallback((f: Found, key: string) => {
    setActive(f); setKey(key); setAddress(key);
    save("hg:wallet", f.name);
  }, [setAddress]);

  // Restore on load: the last looked-up address, and a silent reconnect if the wallet already trusts this site.
  useEffect(() => {
    setAddr(read("hg:addr"));
    const name = read("hg:wallet");
    if (!name) return;
    const t = setTimeout(async () => {
      const f = installed().find((x) => x.name === name);
      if (!f) return;
      const mine = attempt.current;
      try {
        const key = keyOf(await f.p.connect({ onlyIfTrusted: true }), f.p);
        if (key && mine === attempt.current) { setActive(f); setKey(key); }
      } catch {}
    }, 300); // extensions can inject a moment after the page loads
    return () => clearTimeout(t);
  }, []);

  // Follow account switches made inside the wallet extension.
  useEffect(() => {
    if (!active?.p.on) return;
    const changed = (k: Key) => {
      if (k) { setKey(k.toString()); setAddress(k.toString()); return; }
      active.p.connect().then((r) => { const key = keyOf(r, active.p); if (key) adopt(active, key); }).catch(() => { setKey(""); setAddress(""); });
    };
    active.p.on("accountChanged", changed);
    return () => active.p.off?.("accountChanged", changed);
  }, [active, adopt, setAddress]);

  const connectWith = useCallback(async (f: Found) => {
    const mine = ++attempt.current;
    setChoices([]);
    setNote(`Waiting for ${f.name}… No popup? Click the ${f.name} icon in your browser toolbar.`);
    // An earlier request that never answered can block new popups, so clear it first.
    if (pending.current) await Promise.race([f.p.disconnect?.().catch(() => {}), new Promise((r) => setTimeout(r, 500))]);
    pending.current = true;
    const slow = setTimeout(() => { if (mine === attempt.current) setNote(`Still waiting for ${f.name}. Unlock it from the toolbar, then press Connect again.`); }, 12_000);
    try {
      const key = keyOf(await f.p.connect(), f.p);
      if (mine !== attempt.current) return; // a newer click replaced this request
      if (!key) throw new Error("no key");
      pending.current = false; adopt(f, key); setNote("");
    } catch {
      if (mine !== attempt.current) return;
      pending.current = false; setNote("Connection cancelled. Press Connect to try again.");
      setTimeout(() => { if (mine === attempt.current) setNote(""); }, 5000);
    } finally { clearTimeout(slow); }
  }, [adopt]);

  const connect = useCallback(() => {
    const found = installed();
    if (!found.length) { setNote("No Solana wallet found. Install Phantom, Solflare or Backpack, or paste an address."); return; }
    if (found.length > 1) { setNote(""); setChoices(found); return; }
    connectWith(found[0]);
  }, [connectWith]);

  const disconnect = useCallback(() => {
    attempt.current++; pending.current = false;
    active?.p.disconnect?.().catch(() => {});
    setActive(null); setKey(""); setAddress(""); setNote(""); save("hg:wallet", "");
  }, [active, setAddress]);

  /** Ask the connected wallet to sign and send a server-built transaction. Returns the signature. */
  const signAndSend = useCallback(async (base64: string) => {
    if (!active?.p.signAndSendTransaction) throw new Error("This wallet cannot send transactions here.");
    const { Transaction } = await import("@solana/web3.js"); // loaded only when needed
    const res = await active.p.signAndSendTransaction(Transaction.from(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))));
    const sig = typeof res === "string" ? res : res.signature;
    if (!sig) throw new Error("The wallet did not return a signature.");
    return sig;
  }, [active]);

  return (
    <C.Provider value={{ address, wallet, setAddress, connect, disconnect, signAndSend }}>
      {children}
      {(note || choices.length > 0) && (
        <div className="wallet-note" role="status">
          {choices.length > 0 ? <><span>Choose a wallet</span>{choices.map((f) => <button key={f.name} className="btn" onClick={() => connectWith(f)}>{f.name}</button>)}</> : <span>{note}</span>}
          <button className="wallet-x" aria-label="Close" onClick={() => { setNote(""); setChoices([]); }}>✕</button>
        </div>
      )}
    </C.Provider>
  );
}
