import "server-only";
import { cg, NET, Trace, safeMsg } from "./cg";
import { num } from "./util";

type A = Record<string, any>;
const STABLES = new Set(["USDC", "USDT", "PYUSD", "USDS", "USDE", "FDUSD", "USDY", "DAI", "USDG"]);

export async function walletReport(address: string) {
  const trace = new Trace();
  const errors: Record<string, string> = {};
  const safe = async <T,>(k: string, f: () => Promise<T>): Promise<T | null> => {
    try { return await f(); } catch (e) { errors[k] = safeMsg(e); return null; }
  };
  const [bal, pnl] = await Promise.all([
    safe("balances", () => cg<A>("Wallet balances", `/onchain/wallets/${address}/balances`, { networks: NET, sort: "value_usd_desc", per_page: 100 }, trace, 60_000)),
    safe("pnl", () => cg<A>("Wallet PnL", `/onchain/wallets/${address}/pnl`, { networks: NET, per_page: 100 }, trace, 60_000)),
  ]);
  if (!bal && !pnl) throw new Error(errors.balances || "Wallet data unavailable");

  const b = bal?.data?.attributes;
  const holdings = ((b?.balances ?? []) as A[]).map((x) => ({
    address: x.address as string, symbol: (x.symbol ?? "?") as string, name: (x.name ?? "") as string,
    amount: num(x.balance), price: num(x.price_usd), value: num(x.value_usd) ?? 0,
    change24h: num(x.h24_price_change_percentage), liquidity: num(x.total_reserve_in_usd),
  }));
  const total = num(b?.total_value_usd) ?? holdings.reduce((s, h) => s + h.value, 0);
  const priced: ((typeof holdings)[number] & { image?: string })[] = holdings.filter((h) => h.value > 0);
  // Logos for the biggest holdings. The balances call has no image, so look them up by CoinGecko coin id.
  const ids = ((b?.balances ?? []) as A[]).filter((x) => x.coingecko_coin_id && num(x.value_usd)).slice(0, 10);
  if (ids.length) {
    try {
      const coins = await cg<A[]>("Token logos", "/coins/markets", { vs_currency: "usd", ids: ids.map((x) => x.coingecko_coin_id).join(",") }, trace, 3_600_000);
      const byId = new Map(coins.map((c) => [c.id as string, c.image as string]));
      const byToken = new Map(ids.map((x) => [x.address as string, byId.get(x.coingecko_coin_id)]));
      for (const h of priced) h.image = byToken.get(h.address);
    } catch {} // logos are decoration: the tiles fall back to initials
  }
  const share = (h: { value: number }) => (total > 0 ? (h.value / total) * 100 : 0);
  const stableValue = priced.filter((h) => STABLES.has(h.symbol.toUpperCase())).reduce((s, h) => s + h.value, 0);
  const sol = holdings.find((h) => h.symbol.toUpperCase() === "SOL");
  const dayMove = priced.reduce((s, h) => (h.change24h != null ? s + (h.value * h.change24h) / (100 + h.change24h) : s), 0);
  const dust = holdings.filter((h) => h.value > 0 && h.value < 1).length;
  const illiquid = priced.filter((h) => h.liquidity != null && h.liquidity < 50_000 && h.value > total * 0.02);

  const p = pnl?.data?.attributes;
  const stats = ((p?.token_stats ?? []) as A[]).map((x) => ({
    symbol: (x.symbol ?? "?") as string, address: x.address as string,
    realized: num(x.realized_pnl_usd) ?? 0, unrealized: num(x.unrealized_pnl_usd) ?? 0,
    bought: num(x.total_buy_usd) ?? 0, sold: num(x.total_sell_usd) ?? 0,
  }));
  const sorted = [...stats].sort((a, c) => c.realized + c.unrealized - (a.realized + a.unrealized));
  const traded = stats.filter((s) => s.bought > 0);
  const wins = traded.filter((s) => s.realized + s.unrealized > 0).length;

  const facts = {
    address, totalUsd: total, holdingsCount: num(b?.total_holdings) ?? holdings.length,
    solUsd: sol?.value ?? 0, solPct: sol ? share(sol) : 0,
    stablePct: total > 0 ? (stableValue / total) * 100 : 0,
    top: priced.slice(0, 8).map(({ image: _logo, ...h }) => ({ ...h, pct: share(h) })), // logo URLs stay out of the facts
    topPct: priced[0] ? share(priced[0]) : 0, topSymbol: priced[0]?.symbol ?? null,
    top3Pct: priced.slice(0, 3).reduce((s, h) => s + share(h), 0),
    dayMoveUsd: dayMove, dayMovePct: total > 0 ? (dayMove / (total - dayMove)) * 100 : 0,
    dustCount: dust, illiquid: illiquid.map((h) => ({ symbol: h.symbol, value: h.value, liquidity: h.liquidity })),
    realizedUsd: num(p?.total_realized_pnl_usd), unrealizedUsd: num(p?.total_unrealized_pnl_usd),
    tokensTraded: num(p?.total_tokens) ?? traded.length,
    winRatePct: traded.length ? (wins / traded.length) * 100 : null,
    boughtUsd: stats.reduce((a, x) => a + x.bought, 0), soldUsd: stats.reduce((a, x) => a + x.sold, 0),
    pricedCount: priced.length,
    posPnlUsd: sorted.reduce((a, x) => a + Math.max(0, x.realized + x.unrealized), 0), // sum of every token's gain, for the "one-hit wonder" check
    worstBoughtUsd: sorted.length > 1 ? sorted[sorted.length - 1].bought : 0,
    bestList: sorted.slice(0, 3).map((x) => ({ symbol: x.symbol, net: x.realized + x.unrealized })),
    worstList: sorted.slice(-3).reverse().map((x) => ({ symbol: x.symbol, net: x.realized + x.unrealized })),
    pnlBars: [...sorted.slice(0, 5), ...sorted.slice(-5)].filter((x, i, a) => a.findIndex((y) => y.address === x.address) === i).map((x) => ({ symbol: x.symbol, net: x.realized + x.unrealized })),
    best: sorted[0] ? { ...sorted[0], net: sorted[0].realized + sorted[0].unrealized } : null,
    worst: sorted.length > 1 ? { ...sorted[sorted.length - 1], net: sorted[sorted.length - 1].realized + sorted[sorted.length - 1].unrealized } : null,
  };
  return { facts, holdings: priced, sources: trace.items, errors };
}
export type WalletReport = Awaited<ReturnType<typeof walletReport>>;

