import "server-only";
import { cg, NET, Trace, safeMsg } from "./cg";
import { isAddress, num } from "./util";

type A = Record<string, any>; // CoinGecko JSON:API attributes

export interface Flag { level: "high" | "med" | "low" | "good"; title: string; detail: string; src?: string }

/** Turn a ticker, name or address into a Solana token address. */
export async function resolveToken(q: string, trace: Trace): Promise<{ address: string; via: string } | null> {
  q = q.trim();
  if (isAddress(q)) return { address: q, via: "address" };
  const r = await cg<A>("Token search", "/onchain/search/pools", { query: q, network: NET, page: 1 }, trace, 120_000);
  const pool = r.data?.[0];
  const id = pool?.relationships?.base_token?.data?.id as string | undefined; // "solana_<address>"
  return id ? { address: id.replace(/^solana_/, ""), via: `search “${q}”` } : null;
}

export async function tokenReport(address: string) {
  const trace = new Trace();
  const errors: Record<string, string> = {};
  const safe = async <T,>(k: string, f: () => Promise<T>): Promise<T | null> => {
    try { return await f(); } catch (e) { errors[k] = safeMsg(e); return null; }
  };

  const [tok, info, holders, pools] = await Promise.all([
    safe("token", () => cg<A>("Token market data", `/onchain/networks/${NET}/tokens/${address}`, {}, trace, 30_000)),
    safe("info", () => cg<A>("Token info & security", `/onchain/networks/${NET}/tokens/${address}/info`, {}, trace, 600_000)),
    safe("holders", () => cg<A>("Top holders", `/onchain/networks/${NET}/tokens/${address}/top_holders`, { holders: 20 }, trace, 600_000)),
    safe("pools", () => cg<A>("Top pools", `/onchain/networks/${NET}/tokens/${address}/pools`, { page: 1 }, trace, 60_000)),
  ]);

  const t = tok?.data?.attributes ?? {};
  const i = info?.data?.attributes ?? {};
  const poolList: A[] = (pools?.data ?? []).slice(0, 6);
  const top = poolList[0];
  const topPool = top?.attributes?.address as string | undefined;
  const coinId = (i.coingecko_coin_id as string | null) ?? null;

  const [ohlcv, trades, chart, insights] = await Promise.all([
    topPool ? safe("ohlcv", () => cg<A>("Daily OHLCV (top pool)", `/onchain/networks/${NET}/pools/${topPool}/ohlcv/day`, { limit: 90, currency: "usd" }, trace, 300_000)) : null,
    topPool ? safe("trades", () => cg<A>("Recent trades (top pool)", `/onchain/networks/${NET}/pools/${topPool}/trades`, {}, trace, 30_000)) : null,
    coinId ? safe("history", () => cg<A>("Price history (daily, 1y)", `/coins/${coinId}/market_chart`, { vs_currency: "usd", days: 365, interval: "daily" }, trace, 600_000)) : null,
    coinId ? safe("insights", () => cg<A[]>("AI coin insights", "/insights", { coin_id: coinId, per_page: 3 }, trace, 600_000)) : null,
  ]);

  const candles: number[][] = ohlcv?.data?.attributes?.ohlcv_list ?? []; // [ts,o,h,l,c,v] newest first
  const series = [...candles].reverse().map((c) => ({ t: c[0] * 1000, o: c[1], h: c[2], l: c[3], c: c[4], v: c[5] }));
  const history: [number, number][] = chart?.prices ?? [];

  const tradeList = ((trades?.data ?? []) as A[]).slice(0, 30).map((x) => x.attributes);
  const buys = tradeList.filter((x) => x.kind === "buy").length;
  const buyUsd = tradeList.filter((x) => x.kind === "buy").reduce((s, x) => s + (num(x.volume_in_usd) ?? 0), 0);
  const sellUsd = tradeList.filter((x) => x.kind === "sell").reduce((s, x) => s + (num(x.volume_in_usd) ?? 0), 0);

  const holderRows = ((holders?.data?.attributes?.holders ?? []) as A[]).map((h) => ({
    rank: h.rank as number, address: h.address as string, label: (h.label as string) ?? null, pct: num(h.percentage) ?? 0, value: num(h.value),
  }));
  const top10 = holderRows.slice(0, 10).reduce((s, h) => s + h.pct, 0);

  const facts = {
    address,
    name: (t.name ?? i.name ?? "Unknown") as string,
    symbol: (t.symbol ?? i.symbol ?? "?") as string,
    image: (i.image_url ?? t.image_url ?? null) as string | null,
    coinId,
    priceUsd: num(t.price_usd),
    fdvUsd: num(t.fdv_usd),
    marketCapUsd: num(t.market_cap_usd) ?? num(t.fdv_usd),
    liquidityUsd: num(t.total_reserve_in_usd),
    volume24h: num(t.volume_usd?.h24),
    change24h: num(top?.attributes?.price_change_percentage?.h24),
    change7d: history.length > 7 ? ((history[history.length - 1][1] / history[history.length - 8][1]) - 1) * 100 : null,
    change30d: history.length > 30 ? ((history[history.length - 1][1] / history[history.length - 31][1]) - 1) * 100 : null,
    athDrawdown: history.length ? ((history[history.length - 1][1] / Math.max(...history.map((p) => p[1]))) - 1) * 100 : null,
    gtScore: num(i.gt_score),
    gtVerified: !!i.gt_verified,
    mintAuthority: authority(i.mint_authority),
    freezeAuthority: authority(i.freeze_authority),
    honeypot: i.is_honeypot === true || i.is_honeypot === "yes",
    devHoldingPct: num(i.developer_holding_percentage),
    holderCount: num(i.holders?.count),
    top10Pct: holderRows.length ? top10 : null,
    topPoolAgeDays: top?.attributes?.pool_created_at ? (Date.now() - Date.parse(top.attributes.pool_created_at)) / 86_400_000 : null,
    buyRatio24h: tradeList.length ? buys / tradeList.length : null,
    buyUsdRecent: buyUsd, sellUsdRecent: sellUsd,
  };

  const flags = riskFlags(facts, trace, errors);
  return {
    facts, flags, score: riskScore(flags), series, history: history.map(([t0, p]) => ({ t: t0, p })),
    holders: holderRows,
    pools: poolList.map((p) => ({
      name: p.attributes.name as string, address: p.attributes.address as string,
      dex: p.relationships?.dex?.data?.id as string, liquidity: num(p.attributes.reserve_in_usd),
      vol24: num(p.attributes.volume_usd?.h24), change24: num(p.attributes.price_change_percentage?.h24),
    })),
    trades: tradeList.slice(0, 8).map((x) => ({ kind: x.kind as string, usd: num(x.volume_in_usd), at: x.block_timestamp as string, tx: x.tx_hash as string })),
    insights: (insights ?? []).map((x) => ({ title: x.title, text: x.description, at: x.posted_at })),
    sources: trace.items, errors,
  };
}

export type TokenReport = Awaited<ReturnType<typeof tokenReport>>;

/** CoinGecko sends "no" for a revoked authority. Returns true (live), false (revoked) or null (not reported). */
function authority(v: unknown): boolean | null {
  if (v === false || v === "no") return false;
  if (v == null || v === "" || v === "unknown") return null;
  return true;
}

function riskFlags(f: any, trace: Trace, errors: Record<string, string>): Flag[] {
  const sid = (label: string) => trace.items.find((s) => s.label.startsWith(label))?.id;
  const out: Flag[] = [];
  const sec = sid("Token info");
  if (errors.info) out.push({ level: "med", title: "Security data unavailable", detail: "Token info could not be fetched, so mint and freeze authority are unverified." });
  else {
    out.push(f.mintAuthority == null
      ? { level: "low", title: "Mint authority not reported", detail: "The data source does not say whether new supply could be created.", src: sec }
      : f.mintAuthority
      ? { level: "high", title: "Mint authority is live", detail: "The mint authority can still create new supply and dilute holders.", src: sec }
      : { level: "good", title: "Mint authority revoked", detail: "No one can mint new supply.", src: sec });
    out.push(f.freezeAuthority == null
      ? { level: "low", title: "Freeze authority not reported", detail: "The data source does not say whether token accounts could be frozen.", src: sec }
      : f.freezeAuthority
      ? { level: "high", title: "Freeze authority is live", detail: "A freeze authority can freeze token accounts, so holders may be unable to move funds.", src: sec }
      : { level: "good", title: "Freeze authority revoked", detail: "Token accounts cannot be frozen.", src: sec });
    if (f.honeypot) out.push({ level: "high", title: "Honeypot flagged", detail: "GeckoTerminal flags this token as a honeypot.", src: sec });
    if (f.gtScore != null) out.push({ level: f.gtScore < 40 ? "high" : f.gtScore < 65 ? "med" : "good", title: `GT Score ${f.gtScore.toFixed(0)}/100`, detail: "GeckoTerminal’s composite trust score from pool, holder and contract signals.", src: sec });
    if (f.devHoldingPct != null && f.devHoldingPct > 10) out.push({ level: f.devHoldingPct > 25 ? "high" : "med", title: `Developer holds ${f.devHoldingPct.toFixed(1)}%`, detail: "A large developer share can be dumped on the market.", src: sec });
  }
  const hs = sid("Top holders");
  if (f.top10Pct != null) out.push({ level: f.top10Pct > 60 ? "high" : f.top10Pct > 35 ? "med" : "good", title: `Top 10 holders own ${f.top10Pct.toFixed(1)}%`, detail: "Includes any liquidity-pool and exchange accounts the holder list labels.", src: hs });
  const ms = sid("Token market");
  if (f.liquidityUsd != null) out.push({ level: f.liquidityUsd < 50_000 ? "high" : f.liquidityUsd < 250_000 ? "med" : "good", title: `Liquidity ${f.liquidityUsd < 1e6 ? "$" + Math.round(f.liquidityUsd).toLocaleString("en-US") : "$" + (f.liquidityUsd / 1e6).toFixed(2) + "M"}`, detail: "Total reserves across the token’s pools. Thin liquidity means high slippage and easy price manipulation.", src: ms });
  if (f.topPoolAgeDays != null && f.topPoolAgeDays < 7) out.push({ level: "med", title: `Brand new (${f.topPoolAgeDays.toFixed(1)} days)`, detail: "The main pool is less than a week old, so there is little history to judge.", src: sid("Top pools") });
  if (f.liquidityUsd != null && f.volume24h != null && f.liquidityUsd > 0 && f.volume24h / f.liquidityUsd > 15) out.push({ level: "med", title: "Volume far exceeds liquidity", detail: `24h volume is ${(f.volume24h / f.liquidityUsd).toFixed(0)}x liquidity, a pattern common in wash trading and hype spikes.`, src: ms });
  return out;
}

function riskScore(flags: Flag[]) {
  const w = { high: 22, med: 9, low: 3, good: 0 } as const;
  return Math.min(100, flags.reduce((s, f) => s + w[f.level], 0));
}
