"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Skeleton } from "@/components/fx/Fx";
import { Memo, Sources, Stat, useLoad, type Src } from "@/components/Bits";
import { CGMark } from "@/components/Brand";
import Page from "@/components/Page";
import { pct, usd } from "@/lib/util";

type Pool = { name: string; token: string; liquidity: number | null; change24: number | null };
type R = {
  facts: { sol: { usd: number | null; change24h: number | null; vol24: number | null; mcap: number | null }; trending: Pool[]; newPools: Pool[]; insights: { title: string; text: string }[] };
  write: { text: string; by: string; unverified: string[] }; sources: Src[];
};
const tone = (n: number | null) => (n == null ? undefined : n >= 0 ? ("up" as const) : ("down" as const));

export default function Update() {
  const { data, busy, err, run } = useLoad<R>();
  useEffect(() => { run("/api/update"); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const list = (t: string, ps: Pool[]) => (
    <div className="card"><h3>{t}</h3>
      {ps.map((p) => (
        <Link key={p.name + p.token} className="row" href={`/analysis?q=${p.token}`}>
          <span>{p.name}</span><span className="muted">{usd(p.liquidity)} liq</span><b className={tone(p.change24)}>{pct(p.change24)}</b>
        </Link>
      ))}
    </div>
  );
  return (
    <Page title="📺 Today’s Update" sub="Live Solana pulse: SOL, trending and brand-new pools, plus CoinGecko’s own AI commentary.">
      {busy && <Skeleton />}
      {err && <p className="err">{err}</p>}
      {data && <>
        <div className="stats">
          <Stat k="SOL" v={usd(data.facts.sol.usd)} tone={tone(data.facts.sol.change24h)} />
          <Stat k="24h" v={pct(data.facts.sol.change24h)} tone={tone(data.facts.sol.change24h)} />
          <Stat k="24h volume" v={usd(data.facts.sol.vol24)} />
          <Stat k="Market cap" v={usd(data.facts.sol.mcap)} />
        </div>
        <div className="card"><Memo w={data.write} /></div>
        <div className="grid2">{list("Trending pools", data.facts.trending)}{list("New pools", data.facts.newPools)}</div>
        {data.facts.insights.length > 0 && <div className="card"><h3><CGMark size={20} /> CoinGecko AI insights · SOL</h3>{data.facts.insights.map((i, k) => <p key={k}><b>{i.title}</b><br /><span className="muted">{i.text}</span></p>)}</div>}
        <Sources items={data.sources} />
      </>}
    </Page>
  );
}
