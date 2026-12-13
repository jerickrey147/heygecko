"use client";
import { useMemo, useRef, useState } from "react";
import { AddressBar, EmptyHint, Memo, Sources, useLoad, type Src } from "@/components/Bits";
import CardStage, { DEFAULT_LOOK, type Look, type StageApi } from "@/components/CardStage";
import { CountUp, Reveal, Section, ScrollSpy, treemap, useInView, PALETTE, type Sec } from "@/components/Story";
import { Skeleton, useToast } from "@/components/fx/Fx";
import Ticker from "@/components/Ticker";
import Page from "@/components/Page";
import { CHARACTERS, type CardData } from "@/lib/card3d/types";
import { pickTrader } from "@/lib/card3d/traderType";
import { fmt$ } from "@/lib/card3d/fmt";
import { pct, short, usd } from "@/lib/util";

type H = { symbol: string; value: number; amount: number | null; change24h: number | null; liquidity: number | null };
type F = {
  address: string; totalUsd: number; holdingsCount: number; dayMoveUsd: number; dayMovePct: number; realizedUsd: number | null; unrealizedUsd: number | null;
  winRatePct: number | null; tokensTraded: number; stablePct: number; topSymbol: string | null; topPct: number; top3Pct: number; dustCount: number;
  boughtUsd: number; soldUsd: number; bestList: { symbol: string; net: number }[]; worstList: { symbol: string; net: number }[]; pnlBars: { symbol: string; net: number }[];
  illiquid: { symbol: string; liquidity: number | null }[];
  solPct: number; pricedCount: number; posPnlUsd: number; worstBoughtUsd: number;
};
type R = { facts: F; holdings: H[]; write: { text: string; by: string; unverified: string[] }; sources: Src[] };

const SECS: Sec[] = [["value", "Value"], ["pnl", "Profit & loss"], ["holdings", "Holdings"], ["trades", "Trades"], ["mix", "Allocation"], ["risk", "Risk"], ["card", "Your card"]].map(([id, label]) => ({ id, label }));

function cardData(r: R): CardData {
  const f = r.facts, risks: CardData["risks"] = [];
  if (f.topPct > 60) risks.push({ level: "High risk", title: `${f.topSymbol} is ${f.topPct.toFixed(0)}% of the wallet`, text: "One position drives most of the outcome. A single bad day in it moves everything." });
  if (f.stablePct < 5) risks.push({ level: "Medium risk", title: `Only ${f.stablePct.toFixed(1)}% in stablecoins`, text: "There is almost no cushion to buy dips or ride out a drawdown." });
  if (f.illiquid.length) risks.push({ level: "Medium risk", title: `Thin liquidity: ${f.illiquid.map((x) => x.symbol).join(", ")}`, text: "These pools hold under $50K, so selling could move the price against you." });
  if (!risks.length) risks.push({ level: "Low risk", title: "No major flags found", text: "Concentration, stablecoin cushion and liquidity all look reasonable in the data." });
  const tot = f.totalUsd || 1;
  return {
    address: f.address, period: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    totalValue: f.totalUsd, change24h: f.dayMoveUsd, change24hPct: f.dayMovePct, realized: f.realizedUsd ?? 0, unrealized: f.unrealizedUsd ?? 0, tradedTokens: f.tokensTraded,
    holdings: r.holdings.slice(0, 6).map((h) => ({ symbol: h.symbol, value: h.value, share: (h.value / tot) * 100, change: h.change24h ?? 0, liquidity: h.liquidity ? usd(h.liquidity) : "n/a", safety: h.symbol === "SOL" ? "Native" : h.liquidity == null ? "Unknown" : h.liquidity < 50_000 ? "Thin" : "Liquid" })),
    best: f.bestList.map((x) => [x.symbol, x.net]), worst: f.worstList.map((x) => [x.symbol, x.net]), risks,
    trader: pickTrader({
      totalUsd: f.totalUsd, realized: f.realizedUsd ?? 0, unrealized: f.unrealizedUsd ?? 0, boughtUsd: f.boughtUsd, soldUsd: f.soldUsd,
      tokensTraded: f.tokensTraded, winRatePct: f.winRatePct, stablePct: f.stablePct, solPct: f.solPct ?? 0,
      topSymbol: f.topSymbol, topPct: f.topPct, top3Pct: f.top3Pct, pricedCount: f.pricedCount ?? r.holdings.length, holdingsCount: f.holdingsCount, dustCount: f.dustCount, thinCount: f.illiquid.length,
      posPnlUsd: f.posPnlUsd ?? 0, bestSymbol: f.bestList[0]?.symbol ?? null, bestNet: f.bestList[0]?.net ?? 0,
      worstSymbol: f.worstList[0]?.symbol ?? null, worstNet: f.worstList[0]?.net ?? 0, worstBoughtUsd: f.worstBoughtUsd ?? 0,
    }),
  };
}

export default function Recap() {
  const { data, busy, err, run } = useLoad<R>();
  const api = useRef<StageApi>(null), api2 = useRef<StageApi>(null);
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const [status, setStatus] = useState("");
  const toast = useToast();
  const cd = useMemo(() => (data ? cardData(data) : null), [data]);
  const f = data?.facts;

  const save = (b: Blob | null, name: string) => { if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  /** Share on X. X's web intent can't attach images, so we copy the card image to the clipboard (and fall back to
   *  downloading it) and open the compose window with the text + link; the user pastes the image in. On phones with a
   *  native share sheet that supports files, we use that instead so the image attaches directly. */
  const share = async () => {
    if (!cd) return;
    const net = cd.realized + cd.unrealized;
    const text = `My Solana wallet recap on HeyGecko 🦎\nTrader type: ${cd.trader.name}\nTotal P&L: ${net >= 0 ? "+" : "-"}$${Math.abs(net).toFixed(2)} across ${cd.tradedTokens} tokens\nGet yours, powered by @coingecko API:`;
    const url = `${location.origin}/recap`;
    const touch = window.matchMedia?.("(pointer: coarse)").matches;
    const compose = window.open("", "_blank"); if (compose) compose.opener = null; // open now so the popup isn't blocked after the async render
    toast("info", "Rendering your card…");
    let b: Blob | null = null;
    try { b = await (api2.current ?? api.current)?.png("front") ?? null; } catch {}
    if (b && touch) {
      const file = new File([b], "heygecko-recap.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { try { compose?.close(); await navigator.share({ files: [file], text, url, title: "My HeyGecko wallet recap" }); return; } catch { return; } }
    }
    let copied = false;
    if (b) { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); copied = true; } catch {} if (!copied) save(b, "heygecko-recap.png"); }
    const intent = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    if (compose) compose.location.href = intent; else window.open(intent, "_blank", "noopener");
    toast("success", copied ? "Card image copied. Press Ctrl/⌘+V in the X post to attach it 🦎" : "Card image saved. Attach it to your X post 🦎");
  };

  return (
    <Page title="📈 Wallet Recap" sub="Your wallet as a collectible card, then a scroll-through story of value, PnL, holdings, trades and risk.">
      <AddressBar busy={busy} cta="View Recap" onGo={(a) => run(`/api/wallet?mode=recap&address=${a}`)} />
      {busy && <Skeleton />}
      {err && <p className="err">{err}</p>}
      {!data && !busy && !err && <EmptyHint img="/cards/recap.webp" title="Your wallet, as a collectible card" lead="Paste a Solana wallet above, or connect yours, to see its story."
        points={["A 3D card with your PnL you can flip, restyle and save", "A scroll-through story of value, holdings, trades and risk", "Download the card as an image or a short video"]} />}
      {data && f && cd && <>
        <div className="hero-card">
          <CardStage ref={api} data={cd} look={look} onLook={setLook} onRecap={() => document.getElementById("value")?.scrollIntoView({ behavior: "smooth" })} />
          <div className="hero-foot"><div><h3>Wallet Recap</h3><span className="muted">{cd.period} · {short(f.address)}</span></div><button className="btn pink" onClick={share}>𝕏 Share on X</button></div>
          <div className="trader" style={{ ["--c" as string]: CHARACTERS[cd.trader.char].accent }}>
            <img src={CHARACTERS[cd.trader.char].thumb} alt={CHARACTERS[cd.trader.char].name} />
            <div className="trader-main"><small>Your trader type · {CHARACTERS[cd.trader.char].name}, {CHARACTERS[cd.trader.char].role.toLowerCase()}</small><b>{cd.trader.name}</b><p>{cd.trader.reason}</p></div>
            <div className="trader-chips">{cd.trader.traits.map((t) => <span key={t} className="pill">{t}</span>)}</div>
          </div>
        </div>

        <ScrollSpy items={SECS} />
        <div className="story">

          <Section id="value" n={1} label="Value" headline={`Your wallet is worth *${usd(f.totalUsd, false)}*, ${f.dayMoveUsd >= 0 ? "up" : "down"} *${pct(f.dayMovePct)}* in the last 24 hours.`}
            badge={{ icon: "🪙", title: `${f.holdingsCount} holdings`, text: `${data.holdings.length} of them carry a price.` }}>
            <Reveal><div className="bignum"><CountUp to={f.totalUsd} fmt={(n) => fmt$(n)} /></div></Reveal>
            <Reveal delay={150}><div className="chiprow">{data.holdings.slice(0, 8).map((h, i) => <span key={i} className="pill" style={{ borderColor: PALETTE[i % 10] }}>{h.symbol}</span>)}</div></Reveal>
            <Reveal delay={250} className="callout"><Memo w={data.write} /></Reveal>
          </Section>

          <Section id="pnl" n={2} label="Profit & loss"
            headline={(f.realizedUsd ?? 0) + (f.unrealizedUsd ?? 0) >= 0 ? `All-time you are *${usd((f.realizedUsd ?? 0) + (f.unrealizedUsd ?? 0))}* in profit across *${f.tokensTraded}* tokens.` : `Trading has cost you *${usd(Math.abs((f.realizedUsd ?? 0) + (f.unrealizedUsd ?? 0)))}* across *${f.tokensTraded}* tokens.`}
            badge={f.bestList[0] ? { icon: "🏆", title: `Best: ${f.bestList[0].symbol}`, text: `${usd(f.bestList[0].net)} net on that token.` } : undefined}>
            <PnlBars bars={f.pnlBars} />
            <Reveal delay={150}><div className="triple">
              <div><small>Realized</small><b className={(f.realizedUsd ?? 0) >= 0 ? "up" : "down"}>{usd(f.realizedUsd)}</b><span>locked in</span></div>
              <div><small>Unrealized</small><b className={(f.unrealizedUsd ?? 0) >= 0 ? "up" : "down"}>{usd(f.unrealizedUsd)}</b><span>still open</span></div>
              <div><small>Worst call</small><b className="down">{f.worstList[0] ? `${f.worstList[0].symbol} ${usd(f.worstList[0].net)}` : "n/a"}</b><span>biggest drag</span></div>
            </div></Reveal>
          </Section>

          <Section id="holdings" n={3} label="Holdings" headline={`*${f.topSymbol ?? "Your top token"}* is your go-to, with *${f.topPct.toFixed(0)}%* of the wallet across *${data.holdings.length}* priced holdings.`}
            badge={{ icon: "🌐", title: f.topPct > 60 ? "Concentrated" : f.topPct > 35 ? "Balanced" : "Diversified", text: `Top 3 tokens make up ${f.top3Pct.toFixed(0)}%.` }}>
            <Treemap hs={data.holdings} total={f.totalUsd} />
          </Section>

          <Section id="trades" n={4} label="Trades"
            headline={f.winRatePct == null ? "No trade history was found for this wallet." : `You came out ahead on *${f.winRatePct.toFixed(0)}%* of your *${f.tokensTraded}* tokens.`}
            badge={f.winRatePct != null ? { icon: f.winRatePct >= 50 ? "😎" : "😬", title: f.winRatePct >= 50 ? "Winning record" : "Rough record", text: "Counts realized plus unrealized PnL per token." } : undefined}>
            <HBars rows={[["Bought", f.boughtUsd, "#14f195"], ["Sold", f.soldUsd, "#ffb347"]]} />
            <Reveal delay={200}><div className="triple">
              <div><small>Total bought</small><b>{usd(f.boughtUsd)}</b><span>cost basis in</span></div>
              <div><small>Total sold</small><b>{usd(f.soldUsd)}</b><span>proceeds out</span></div>
              <div><small>Tokens traded</small><b>{f.tokensTraded}</b><span>all time</span></div>
            </div></Reveal>
          </Section>

          <Section id="mix" n={5} label="Allocation" headline={`Stablecoins are *${f.stablePct.toFixed(1)}%* of the wallet. Your top three tokens hold *${f.top3Pct.toFixed(0)}%*.`}>
            <Donut hs={data.holdings} total={f.totalUsd} />
          </Section>

          <Section id="risk" n={6} label="Risk" headline={`Here is what could *hurt*, based on the data.`}>
            <div className="risks">{cd.risks.map((r, i) => <Reveal key={i} delay={i * 120}><div className={`riskcard ${r.level.startsWith("High") ? "hi" : r.level.startsWith("Med") ? "md" : "lo"}`}><b>{r.level} · {r.title}</b><p>{r.text}</p></div></Reveal>)}</div>
          </Section>

          <Section id="card" n={7} label="Your card" headline="Your *HeyGecko* card. Save it as a video or an image to share.">
            <WhenNear><Reveal><CardStage ref={api2} data={cd} look={look} controls={false} /></Reveal></WhenNear>
            <div className="actions">
              <button className="btn pink" onClick={share}>𝕏 Share on X</button>
              <button className="btn ghost" onClick={async () => { setStatus("Rendering…"); save(await (api2.current ?? api.current)!.png("front"), "heygecko-front.png"); setStatus("Saved."); }}>⬇ Front PNG</button>
              <button className="btn ghost" onClick={async () => { setStatus("Rendering…"); save(await (api2.current ?? api.current)!.png("back"), "heygecko-back.png"); setStatus("Saved."); }}>⬇ Back PNG</button>
              <button className="btn ghost" onClick={async () => { if (!window.MediaRecorder) { setStatus("Recording isn’t supported in this browser."); return; } setStatus("Recording 5s…"); save(await (api2.current ?? api.current)!.record(5), "heygecko-card.webm"); setStatus("Saved."); }}>⏺ Record WebM</button>
              <span className="muted" role="status">{status}</span>
            </div>
          </Section>
        </div>
        <Sources items={data.sources} />
        <Ticker />
      </>}
    </Page>
  );
}

/** Renders its children only once it is scrolled near the viewport, so heavy WebGL content isn't built on page load. */
function WhenNear({ children }: { children: React.ReactNode }) {
  const [ref, near] = useInView<HTMLDivElement>("300px 0px 300px 0px");
  return <div ref={ref} style={{ minHeight: 360 }}>{near && children}</div>;
}

/** Diverging vertical bars: the best token is highlighted, bars grow up/down from a baseline on scroll. */
function PnlBars({ bars }: { bars: { symbol: string; net: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [ref, seen] = useInView<HTMLDivElement>();
  const mx = Math.max(1, ...bars.map((b) => Math.abs(b.net))), top = bars.reduce((a, b, i) => (b.net > bars[a].net ? i : a), 0);
  return (
    <Reveal>
      <div className="pnl" ref={ref}>
        <div className="pnl-tip">{hover != null ? <><b>{bars[hover].symbol}</b> <span className={bars[hover].net >= 0 ? "up" : "down"}>{usd(bars[hover].net)}</span></> : <span className="muted">Hover a bar</span>}</div>
        <div className="pnl-plot">
          <div className="pnl-axis" />
          {bars.map((b, i) => (
            <div key={i} className="pnl-col" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <div className="pnl-half up">{b.net > 0 && <i className={i === top ? "best" : ""} style={{ height: seen ? `${(b.net / mx) * 100}%` : 0, transitionDelay: `${i * 70}ms` }} />}</div>
              <div className="pnl-half dn">{b.net < 0 && <i style={{ height: seen ? `${(-b.net / mx) * 100}%` : 0, transitionDelay: `${i * 70}ms` }} />}</div>
              <span>{b.symbol}</span>
            </div>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

function HBars({ rows }: { rows: [string, number, string][] }) {
  const mx = Math.max(1, ...rows.map((r) => r[1])), [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div className="hbars" ref={ref}>
      {rows.map(([k, v, c], i) => <div key={k} className="hb"><span>{k}</span><div><i style={{ width: seen ? `${Math.max(2, (v / mx) * 100)}%` : 0, background: c, transitionDelay: `${i * 150}ms` }} /></div><b>{usd(v)}</b></div>)}
    </div>
  );
}

function Treemap({ hs, total }: { hs: H[]; total: number }) {
  const top = hs.slice(0, 9), rest = hs.slice(9), restV = rest.reduce((s, h) => s + h.value, 0);
  const tiles = [...top.map((h) => ({ s: h.symbol, v: h.value })), ...(restV > 0 ? [{ s: `${rest.length} more`, v: restV }] : [])].filter((t) => t.v > 0);
  const rects = useMemo(() => treemap(tiles.map((t) => t.v)), [hs]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div className={`tm ${seen ? "in" : ""}`} ref={ref}>
      {tiles.map((t, i) => { const r = rects[i]; return (
        <div key={i} className="tm-t" style={{ left: `${r.x}%`, top: `${(r.y / 52) * 100}%`, width: `${r.w}%`, height: `${(r.h / 52) * 100}%`, transitionDelay: `${i * 80}ms`, ["--c" as string]: PALETTE[i % 10] }}>
          <div><b>{t.s}</b>{r.w > 12 && r.h > 12 && <><strong>{((t.v / total) * 100).toFixed(0)}%</strong><span>{usd(t.v)}</span></>}</div>
        </div>); })}
    </div>
  );
}

function Donut({ hs, total }: { hs: H[]; total: number }) {
  const parts = hs.slice(0, 8).map((h, i) => ({ s: h.symbol, v: h.value, c: PALETTE[i % 10] }));
  const other = total - parts.reduce((a, b) => a + b.v, 0); if (other > 0.5) parts.push({ s: "Other", v: other, c: "#4b5f55" });
  const C = 2 * Math.PI * 70; let off = 0; const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div className="donut" ref={ref}>
      <svg viewBox="0 0 180 180" width="260" height="260">
        <circle cx="90" cy="90" r="70" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="26" />
        {parts.map((p, i) => { const len = (p.v / total) * C, el = <circle key={i} cx="90" cy="90" r="70" fill="none" stroke={p.c} strokeWidth="26" strokeDasharray={`${seen ? Math.max(0, len - 2) : 0} ${C}`} strokeDashoffset={-off} transform="rotate(-90 90 90)" style={{ transition: `stroke-dasharray 900ms cubic-bezier(.2,.8,.2,1) ${i * 110}ms` }} />; off += len; return el; })}
        <text x="90" y="86" textAnchor="middle" fill="#9fd8b0" fontSize="10">TOTAL</text><text x="90" y="106" textAnchor="middle" fill="#fff" fontSize="17" fontWeight="700">{usd(total)}</text>
      </svg>
      <ul>{parts.map((p, i) => <li key={i}><i style={{ background: p.c }} /><span>{p.s}</span><b>{((p.v / total) * 100).toFixed(1)}%</b><em>{usd(p.v)}</em></li>)}</ul>
    </div>
  );
}
