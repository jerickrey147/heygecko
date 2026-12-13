"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Skeleton, Swap } from "@/components/fx/Fx";
import { Candles, EmptyHint, Line, Memo, Sources, Stat, useLoad, type Src } from "@/components/Bits";
import { CGMark } from "@/components/Brand";
import Page from "@/components/Page";
import SolanaActions from "@/components/SolanaActions";
import type { TokenReport } from "@/lib/token";
import { pct, short, usd } from "@/lib/util";

type R = TokenReport & { memo: { text: string; by: string }; resolvedVia: string; sources: Src[] };
const tone = (n: number | null) => (n == null ? undefined : n >= 0 ? ("up" as const) : ("down" as const));
const ICON = { high: "🔴", med: "🟠", low: "🟡", good: "🟢" } as const;

function Inner() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const { data, busy, err, run } = useLoad<R>();
  const go = (v = q) => v.trim().length > 1 && run(`/api/token?q=${encodeURIComponent(v.trim())}`);
  useEffect(() => { const p = params.get("q"); if (p) { setQ(p); go(p); } }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  const f = data?.facts;
  return (
    <Page title="🔍 Gecko Analysis" sub="Full token due diligence: price history, pools, OHLCV, security, holders and trades, with every figure traced to its API call.">
      <div className="card bar">
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} placeholder="Token address or ticker (e.g. JUP, BONK)" spellCheck={false} />
        <button className="btn" disabled={busy} onClick={() => go()}><Swap text={busy ? "Digging…" : "Explore Analysis"} /></button>
      </div>
      {busy && <Skeleton />}
      {err && <p className="err">{err}</p>}
      {!data && !busy && !err && <EmptyHint img="/cards/analysis.webp" title="Dig into any Solana token" lead="Enter a token address or ticker above to start the due diligence."
        points={["Price history, liquidity pools and OHLCV candles", "Security checks and a holder breakdown", "Every figure traced back to its API call"]}
        chips={[{ label: "JUP", href: "/analysis?q=JUP" }, { label: "BONK", href: "/analysis?q=BONK" }, { label: "WIF", href: "/analysis?q=WIF" }]} />}
      {data && f && <>
        <div className="card tokhead">
          {f.image && <img src={f.image} alt="" width={56} height={56} />}
          <div><h2>{f.name} <small>{f.symbol}</small></h2><code>{f.address}</code> <a href={`https://solscan.io/token/${f.address}`} target="_blank" rel="noreferrer">Solscan ↗</a></div>
          <div className={`score ${data.score > 55 ? "bad" : data.score > 25 ? "mid" : "ok"}`}><b>{data.score}</b><span>risk / 100</span></div>
        </div>
        <p className="muted">Higher risk score means more warning signs. <Link href="/#faq">What do these terms mean?</Link></p>
        <SolanaActions mint={f.address} symbol={f.symbol} score={data.score} />
        <div className="stats">
          <Stat k="Price" v={usd(f.priceUsd)} />
          <Stat k="24h" v={pct(f.change24h)} tone={tone(f.change24h)} />
          <Stat k="7d" v={pct(f.change7d)} tone={tone(f.change7d)} />
          <Stat k="30d" v={pct(f.change30d)} tone={tone(f.change30d)} />
          <Stat k="Market cap / FDV" v={usd(f.marketCapUsd)} />
          <Stat k="Liquidity" v={usd(f.liquidityUsd)} />
          <Stat k="24h volume" v={usd(f.volume24h)} />
          <Stat k="Holders" v={f.holderCount ? f.holderCount.toLocaleString("en-US") : "n/a"} />
        </div>
        <div className="card"><h3>Gecko memo</h3><Memo w={data.memo} /></div>
        <div className="grid2">
          <div className="card"><h3>Price · 1 year (daily)</h3>{f.coinId ? <Line pts={data.history.map((h) => h.p)} /> : <p className="muted">Not listed on CoinGecko yet, so long history is unavailable.</p>}</div>
          <div className="card"><h3>OHLCV · 90 days (top pool)</h3><Candles s={data.series} /></div>
        </div>
        <div className="card"><h3>Security & risk flags</h3>
          {data.flags.map((x, i) => <div className="flag" key={i}><span>{ICON[x.level]}</span><div><b>{x.title}</b>{x.src && <sup className="cite">{x.src}</sup>}<br /><span className="muted">{x.detail}</span></div></div>)}
        </div>
        <div className="grid2">
          <div className="card"><h3>Top holders {f.top10Pct != null && <small>· top 10 = {f.top10Pct.toFixed(1)}%</small>}</h3>
            {data.holders.slice(0, 10).map((h) => <a className="row" key={h.address} href={`https://solscan.io/account/${h.address}`} target="_blank" rel="noreferrer"><span>#{h.rank} {h.label ?? short(h.address)}</span><b>{h.pct.toFixed(2)}%</b></a>)}
          </div>
          <div className="card"><h3>Pools</h3>
            {data.pools.map((p) => <div className="row" key={p.address}><span>{p.name} <small className="muted">{p.dex}</small></span><span className="muted">{usd(p.liquidity)}</span><b className={tone(p.change24)}>{pct(p.change24)}</b></div>)}
            <h3>Recent trades</h3>
            {data.trades.map((t) => <a className="row" key={t.tx} href={`https://solscan.io/tx/${t.tx}`} target="_blank" rel="noreferrer"><span className={t.kind === "buy" ? "up" : "down"}>{t.kind.toUpperCase()}</span><span>{usd(t.usd)}</span><span className="muted">{new Date(t.at).toLocaleTimeString()}</span></a>)}
          </div>
        </div>
        {data.insights.length > 0 && <div className="card"><h3><CGMark size={20} /> CoinGecko AI insights</h3>{data.insights.map((i, k) => <p key={k}><b>{i.title}</b><br /><span className="muted">{i.text}</span></p>)}</div>}
        {Object.keys(data.errors).length > 0 && <p className="muted">Some sections were unavailable: {Object.keys(data.errors).join(", ")}.</p>}
        <p className="muted">Resolved via {data.resolvedVia}. <Link href="/update">Browse trending →</Link> This is data, not financial advice.</p>
        <Sources items={data.sources} />
      </>}
    </Page>
  );
}
export default function Analysis() { return <Suspense><Inner /></Suspense>; }
