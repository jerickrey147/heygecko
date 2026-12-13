import "server-only";
import { cg, NET, Trace, safeMsg } from "./cg";
import { num } from "./util";

type A = Record<string, any>;
const row = (p: A) => ({
  name: p.attributes.name as string, address: p.attributes.address as string,
  token: ((p.relationships?.base_token?.data?.id as string) ?? "").replace(/^solana_/, ""),
  price: num(p.attributes.base_token_price_usd), liquidity: num(p.attributes.reserve_in_usd),
  vol24: num(p.attributes.volume_usd?.h24), change1h: num(p.attributes.price_change_percentage?.h1),
  change24: num(p.attributes.price_change_percentage?.h24),
  buys: num(p.attributes.transactions?.h24?.buys), sells: num(p.attributes.transactions?.h24?.sells),
  age: p.attributes.pool_created_at as string,
});

/** A Solana market snapshot: SOL price, trending pools, brand-new pools and CoinGecko's own commentary. */
export async function marketUpdate() {
  const trace = new Trace();
  const errors: Record<string, string> = {};
  const safe = async <T,>(k: string, f: () => Promise<T>): Promise<T | null> => {
    try { return await f(); } catch (e) { errors[k] = safeMsg(e); return null; }
  };
  const [price, trending, fresh, insights, hot] = await Promise.all([
    safe("price", () => cg<A>("SOL price", "/simple/price", { ids: "solana", vs_currencies: "usd", include_24hr_change: "true", include_24hr_vol: "true", include_market_cap: "true" }, trace, 30_000)),
    safe("trending", () => cg<A>("Trending Solana pools", `/onchain/networks/${NET}/trending_pools`, { duration: "24h" }, trace, 120_000)),
    safe("new", () => cg<A>("New Solana pools", `/onchain/networks/${NET}/new_pools`, {}, trace, 120_000)),
    safe("insights", () => cg<A[]>("AI coin insights (SOL)", "/insights", { coin_id: "solana", per_page: 3 }, trace, 600_000)),
    safe("hot", () => cg<A>("Trending coins", "/search/trending", {}, trace, 300_000)),
  ]);
  if (!price && !trending && !fresh) throw new Error(errors.price || "Market data unavailable");
  const s = price?.solana;
  const trend = ((trending?.data ?? []) as A[]).slice(0, 8).map(row);
  const nu = ((fresh?.data ?? []) as A[]).map(row).filter((r) => (r.liquidity ?? 0) > 5_000).slice(0, 6);
  const facts = {
    at: new Date().toISOString(),
    sol: { usd: num(s?.usd), change24h: num(s?.usd_24h_change), vol24: num(s?.usd_24h_vol), mcap: num(s?.usd_market_cap) },
    trending: trend, newPools: nu,
    topMover: [...trend].sort((a, b) => Math.abs(b.change24 ?? 0) - Math.abs(a.change24 ?? 0))[0] ?? null,
    insights: (insights ?? []).map((i) => ({ title: i.title, text: i.description, at: i.posted_at })),
    trendingCoins: ((hot?.coins ?? []) as A[]).slice(0, 5).map((c) => ({ name: c.item.name, symbol: c.item.symbol, rank: c.item.market_cap_rank })),
  };
  return { facts, sources: trace.items, errors };
}
export type MarketUpdate = Awaited<ReturnType<typeof marketUpdate>>;
