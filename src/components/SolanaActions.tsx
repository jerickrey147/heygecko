"use client";
import { useState } from "react";
import { useWallet } from "@/components/WalletProvider";
import { useToast } from "@/components/fx/Fx";

/** On-chain and sharing actions for a finished token check. */
export default function SolanaActions({ mint, symbol, score }: { mint: string; symbol: string; score: number }) {
  const { wallet, connect, signAndSend } = useWallet();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState({ mint: "", tx: "" });
  // Our own page, so a shared link never depends on a third-party Blink viewer being online.
  const link = () => `${location.origin}/analysis?q=${mint}`;

  async function record() {
    if (!wallet) return connect(); // press again once connected
    setBusy(true);
    try {
      const r = await fetch(`/api/actions/check?mint=${mint}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ account: wallet }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.message);
      setDone({ mint, tx: await signAndSend(j.transaction) });
      toast("success", "Sent to Solana");
    } catch (e) {
      toast("error", e instanceof Error && e.message ? e.message.slice(0, 120) : "Transaction cancelled");
    } finally { setBusy(false); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(link()); toast("success", "Link copied"); } catch { toast("error", "Could not copy the link"); }
  }
  const share = () => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(`I checked ${symbol.slice(0, 12)} with HeyGecko: risk ${score}/100 (higher = more warnings). Check it yourself:`)}&url=${encodeURIComponent(link())}`, "_blank", "noopener");

  return (
    <div className="card">
      <h3>Solana actions</h3>
      <p className="muted">Record this check on Solana with your wallet. It writes a short memo, moves no tokens and costs only the network fee. A record is not a safety guarantee.</p>
      <div className="sol-actions">
        <button className="btn" disabled={busy} onClick={record}>{busy ? "Waiting for wallet…" : wallet ? "Record on Solana" : "Connect to record"}</button>
        <button className="btn ghost" onClick={share}>Share on X</button>
        <button className="btn ghost" onClick={copy}>Copy check link</button>
        <a className="btn ghost" href={`https://solscan.io/token/${mint}`} target="_blank" rel="noreferrer">Token on Solscan ↗</a>
      </div>
      {done.tx && done.mint === mint && <p><a href={`https://solscan.io/tx/${done.tx}`} target="_blank" rel="noreferrer">See your record on Solscan ↗</a></p>}
    </div>
  );
}
