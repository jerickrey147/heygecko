"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Sparkles, TriangleAlert } from "lucide-react";
import { CGMark } from "./Brand";
import { Checkbox, ClearInput, Pop, Swap, useToast } from "./fx/Fx";
import { useWallet } from "./WalletProvider";
import { isAddress, short } from "@/lib/util";
import { SAMPLE_WALLET } from "@/lib/sample";

export type Src = { id: string; label: string; endpoint: string; cached: boolean };

export function Sources({ items }: { items: Src[] }) {
  if (!items.length) return null;
  return (
    <details className="card sources">
      <summary><CGMark size={18} /> {items.length} CoinGecko API calls behind this report</summary>
      <ul>{items.map((s) => <li key={s.id}><b>{s.id}</b> {s.label} <code>{s.endpoint.replace(/(x-cg|key)[^&]*/, "")}</code>{s.cached && <em> · cached</em>}</li>)}</ul>
    </details>
  );
}

export function Memo({ w }: { w: { text: string; by: string; unverified: string[] } }) {
  const html = w.text.split("\n").map((l, i) => <p key={i} dangerouslySetInnerHTML={{ __html: l.replace(/[&<]/g, (c) => (c === "&" ? "&amp;" : "&lt;")).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[(S\d+)\]/g, '<sup class="cite">$1</sup>') }} />);
  return (
    <div className="memo">
      {html}
      <small>{w.by === "gemini" ? <><Sparkles size={13} style={{ verticalAlign: -2, marginRight: 4 }} />Written by Gemini from the data above</> : "Written by the built-in rules engine"}{w.unverified.length > 0 && <span className="warn"> · <TriangleAlert size={13} style={{ verticalAlign: -2 }} /> unverified figures: {w.unverified.join(", ")}</span>}</small>
    </div>
  );
}

export function AddressBar({ onGo, busy, cta }: { onGo: (a: string) => void; busy: boolean; cta: string }) {
  const { address, setAddress, connect, error } = useWallet();
  const toast = useToast();
  const [val, setVal] = useState<string | null>(null);
  const [local, setLocal] = useState("");
  const [shake, setShake] = useState(false);
  const [remember, setRemember] = useState(true);
  const cur = val ?? address;
  useEffect(() => { try { setRemember(localStorage.getItem("hg:remember") !== "0"); } catch {} }, []);
  useEffect(() => { if (error) toast("error", error); }, [error]); // eslint-disable-line
  const go = (a: string) => {
    const t = a.trim();
    if (!isAddress(t)) { const m = "Enter a valid Solana wallet address."; setLocal(m); toast("error", m); setShake(true); setTimeout(() => setShake(false), 520); return; }
    setLocal(""); setAddress(t);
    if (!remember) { try { localStorage.removeItem("hg:addr"); } catch {} }
    onGo(t);
  };
  return (
    <div className={`card bar ${shake ? "shake" : ""}`}>
      <ClearInput value={cur} onChange={setVal} onClear={() => setVal("")} placeholder="Paste a Solana wallet address" spellCheck={false} onKeyDown={(e) => e.key === "Enter" && go(cur)} />
      <button className="btn" disabled={busy} onClick={() => go(cur)}><Swap text={busy ? "Sniffing…" : cta} /></button>
      <button className="btn ghost" onClick={connect}>Connect</button>
      <button className="btn ghost" onClick={() => { setVal(SAMPLE_WALLET); go(SAMPLE_WALLET); }}>Try {short(SAMPLE_WALLET)}</button>
      <div style={{ flexBasis: "100%" }}><Checkbox checked={remember} label="Remember this wallet on this device" onChange={(v) => { setRemember(v); try { localStorage.setItem("hg:remember", v ? "1" : "0"); if (!v) localStorage.removeItem("hg:addr"); } catch {} toast("info", v ? "Wallet will be remembered" : "Wallet won’t be saved"); }} /></div>
      {local && <p className="err">{local}</p>}
    </div>
  );
}

export function Stat({ k, v, tone }: { k: string; v: string; tone?: "up" | "down" }) {
  return <div className="stat"><span>{k}</span><b className={tone}><Pop value={v} /></b></div>;
}

/** Inline SVG line chart. */
export function Line({ pts, h = 120 }: { pts: number[]; h?: number }) {
  if (pts.length < 2) return <p className="muted">Not enough history.</p>;
  const w = 600, mn = Math.min(...pts), mx = Math.max(...pts), r = mx - mn || 1;
  const d = pts.map((p, i) => `${i ? "L" : "M"}${((i / (pts.length - 1)) * w).toFixed(1)},${(h - 6 - ((p - mn) / r) * (h - 12)).toFixed(1)}`).join("");
  const up = pts[pts.length - 1] >= pts[0];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="chart" preserveAspectRatio="none">
      <path d={`${d}L${w},${h}L0,${h}Z`} fill={up ? "rgba(163,255,60,.12)" : "rgba(255,90,90,.12)"} />
      <path d={d} fill="none" stroke={up ? "#a3ff3c" : "#ff6b6b"} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Inline SVG candlesticks. */
export function Candles({ s }: { s: { o: number; h: number; l: number; c: number }[] }) {
  if (s.length < 2) return <p className="muted">No OHLCV data.</p>;
  const w = 600, h = 160, mn = Math.min(...s.map((x) => x.l)), mx = Math.max(...s.map((x) => x.h)), r = mx - mn || 1;
  const y = (v: number) => h - 6 - ((v - mn) / r) * (h - 12), bw = w / s.length;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="chart" preserveAspectRatio="none">
      {s.map((x, i) => { const up = x.c >= x.o, c = up ? "#a3ff3c" : "#ff6b6b", cx = i * bw + bw / 2; return (
        <g key={i} stroke={c} fill={c}><line x1={cx} x2={cx} y1={y(x.h)} y2={y(x.l)} vectorEffect="non-scaling-stroke" /><rect x={cx - bw * 0.35} width={bw * 0.7} y={Math.min(y(x.o), y(x.c))} height={Math.max(1, Math.abs(y(x.o) - y(x.c)))} stroke="none" /></g>); })}
    </svg>
  );
}

export function useLoad<T>() {
  const [data, setData] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (url: string) => {
    setBusy(true); setErr(""); setData(null);
    try { const r = await fetch(url); const j = await r.json(); if (!r.ok) throw new Error(j.error || "Request failed"); setData(j); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return { data, busy, err, run };
}

/** Shown on a tool page before anything has been analysed, so the page never looks empty or broken. */
export function EmptyHint({ img, title, lead, points, chips }: { img: string; title: string; lead: string; points: string[]; chips?: { label: string; href: string }[] }) {
  return (
    <section className="card empty" aria-label="What you will get">
      <img src={img} alt="" loading="lazy" />
      <div>
        <h3>{title}</h3>
        <p className="muted">{lead}</p>
        <ul>{points.map((t) => <li key={t}><Check size={16} />{t}</li>)}</ul>
        {chips && <div className="empty-chips"><span className="muted">Try one:</span>{chips.map((c) => <Link key={c.label} href={c.href} className="chip">{c.label}</Link>)}</div>}
      </div>
    </section>
  );
}
