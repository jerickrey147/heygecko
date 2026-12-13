"use client";
import { useEffect, useState } from "react";
import { AddressBar, EmptyHint, Memo, Sources, Stat, useLoad, type Src } from "@/components/Bits";
import { Skeleton } from "@/components/fx/Fx";
import Page from "@/components/Page";
import { TrophyHero, TrophyShelf } from "@/components/Trophies";
import type { Trophy } from "@/lib/trophies";
import { short, usd } from "@/lib/util";

type R = { facts: { address: string; totalUsd: number; topSymbol: string; topPct: number; stablePct: number; dustCount: number }; trophies: Trophy[]; write: { text: string; by: string; unverified: string[] }; sources: Src[] };

export default function Roast() {
  const { data, busy, err, run } = useLoad<R>();
  const [pick, setPick] = useState("");
  useEffect(() => { setPick(data?.trophies?.[0]?.id ?? ""); }, [data]);
  const won = data?.trophies ?? [];
  const hero = won.find((t) => t.id === pick) ?? won[0];
  return (
    <Page title="🔥 Roast My Wallet" sub="Our gecko reads your real holdings and PnL, then roasts the portfolio (never you).">
      <AddressBar busy={busy} cta="Get Roasted" onGo={(a) => run(`/api/wallet?mode=roast&address=${a}`)} />
      {busy && <Skeleton />}
      {err && <p className="err">{err}</p>}
      {!data && !busy && !err && <EmptyHint img="/cards/roast.webp" title="The gecko is warming up the grill" lead="Paste any Solana wallet above, or connect yours, and get roasted."
        points={["A witty roast grounded in your real holdings and PnL", "Bronze, Silver and Gold trophies to collect", "A shareable trophy card for X"]} />}
      {data && <>
        {hero
          ? <TrophyHero t={hero} wallet={short(data.facts.address)} />
          : <div className="card roast"><img src="/cards/roast.webp" alt="" /><div className="memo"><p><b>No trophies this time.</b></p><p className="muted">Your wallet is annoyingly clean. Trade a bit more and come back for a Bronze.</p></div></div>}
        <div className="card"><Memo w={data.write} /></div>
        <div className="stats">
          <Stat k="Wallet value" v={usd(data.facts.totalUsd)} />
          <Stat k="Biggest bag" v={`${data.facts.topSymbol ?? "n/a"} · ${data.facts.topPct.toFixed(0)}%`} />
          <Stat k="Stablecoins" v={`${data.facts.stablePct.toFixed(1)}%`} />
          <Stat k="Dust tokens" v={String(data.facts.dustCount)} />
        </div>
        <TrophyShelf won={won} active={hero?.id ?? ""} onPick={setPick} />
        <Sources items={data.sources} />
      </>}
    </Page>
  );
}
