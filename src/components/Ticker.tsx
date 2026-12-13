"use client";
import { useEffect, useState } from "react";
import { pct, usd } from "@/lib/util";

type P = { name: string; price: number | null; change24: number | null };
/** Bottom market ticker: trending Solana pools, scrolling continuously. */
export default function Ticker() {
  const [items, setItems] = useState<P[]>([]);
  useEffect(() => { fetch("/api/update").then((r) => r.json()).then((j) => setItems(j?.facts?.trending ?? [])).catch(() => {}); }, []);
  if (!items.length) return null;
  const row = items.map((p, i) => <span key={i} className="tk"><b>{p.name}</b> {usd(p.price)} <em className={(p.change24 ?? 0) >= 0 ? "up" : "down"}>{pct(p.change24)}</em></span>);
  return <div className="ticker" aria-hidden><div className="track">{row}{row}</div></div>;
}
