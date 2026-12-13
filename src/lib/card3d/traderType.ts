import type { CharId } from "./types";

/** Trader Type engine. Pure function of the wallet's recap facts, so it can run on the server or in the browser.
 *  Types are checked in priority order and the first match wins; every type maps to one of the 5 recap characters. */
export interface TraderInput {
  totalUsd: number; realized: number; unrealized: number; boughtUsd: number; soldUsd: number;
  tokensTraded: number; winRatePct: number | null; stablePct: number; solPct: number;
  topSymbol: string | null; topPct: number; top3Pct: number;
  pricedCount: number; holdingsCount: number; dustCount: number; thinCount: number;
  posPnlUsd: number; bestSymbol: string | null; bestNet: number; worstSymbol: string | null; worstNet: number; worstBoughtUsd: number;
}
export interface Trader { id: string; name: string; char: CharId; reason: string; traits: string[] }

const NON_BETS = new Set(["SOL", "USDC", "USDT", "PYUSD", "USDS", "USDE", "FDUSD", "USDY", "DAI", "USDG"]);
const usd = (n: number) => `$${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`;
const sgn = (n: number) => `${n < 0 ? "-" : "+"}${usd(n)}`;
const p0 = (n: number) => `${Math.round(n)}%`;

type Def = { id: string; name: string; char: CharId; test: (i: TraderInput, m: M) => string | null };
type M = { net: number; sold: number; traded: number; dustPct: number; worstLoss: number };

const DEFS: Def[] = [
  { id: "hatchling", name: "Gecko Hatchling", char: "pip", test: (i) =>
    i.tokensTraded < 3 && i.boughtUsd < 100 && i.totalUsd < 250 ? `Only ${i.tokensTraded} token${i.tokensTraded === 1 ? "" : "s"} traded and ${usd(i.boughtUsd)} put in so far.` : null },
  { id: "sniper", name: "Sniper", char: "scope", test: (i, m) =>
    i.tokensTraded >= 3 && i.tokensTraded <= 15 && (i.winRatePct ?? 0) >= 65 && m.net > 0 ? `${p0(i.winRatePct!)} win rate across ${i.tokensTraded} tokens, ${sgn(m.net)} net.` : null },
  { id: "diamond", name: "Diamond Hand", char: "bedrock", test: (i, m) =>
    i.boughtUsd >= 50 && i.totalUsd >= 50 && m.sold < 0.2 && i.topPct >= 50 ? `Sold just ${p0(m.sold * 100)} of what you bought, and ${i.topSymbol ?? "one token"} is ${p0(i.topPct)} of the wallet.` : null },
  { id: "degen", name: "Degen Ape", char: "yolo", test: (i, m) =>
    m.traded >= 10 && i.stablePct < 5 && (i.thinCount >= 2 || m.dustPct >= 40)
      ? `${m.traded} tokens traded, ${i.stablePct.toFixed(1)}% stables, ${i.thinCount >= 2 ? `${i.thinCount} thin pools` : `${p0(m.dustPct)} of holdings are dust`}.` : null },
  { id: "allin", name: "All-In Gambler", char: "yolo", test: (i) =>
    i.totalUsd >= 25 && i.topPct >= 80 && i.topSymbol != null && !NON_BETS.has(i.topSymbol.toUpperCase()) ? `${i.topSymbol} is ${p0(i.topPct)} of the whole wallet.` : null },
  { id: "solmaxi", name: "Solana Maxi", char: "bedrock", test: (i) => (i.totalUsd >= 25 && i.solPct >= 70 ? `${p0(i.solPct)} of the wallet is SOL.` : null) },
  { id: "stable", name: "Stable Strategist", char: "scope", test: (i) => (i.totalUsd >= 25 && i.stablePct >= 30 ? `${p0(i.stablePct)} sits in stablecoins, dry powder ready for dips.` : null) },
  { id: "roundtrip", name: "Round-Tripper", char: "pip", test: (i, m) =>
    i.boughtUsd >= 100 && m.sold >= 0.8 && Math.abs(m.net) / i.boughtUsd <= 0.02 ? `Bought ${usd(i.boughtUsd)}, sold ${usd(i.soldUsd)}, finished ${((Math.abs(m.net) / i.boughtUsd) * 100).toFixed(1)}% from even.` : null },
  { id: "onehit", name: "One-Hit Wonder", char: "yolo", test: (i, m) =>
    i.tokensTraded >= 3 && m.net > 0 && i.posPnlUsd > 0 && i.bestNet / i.posPnlUsd >= 0.7 ? `${i.bestSymbol ?? "One token"} made ${p0((i.bestNet / i.posPnlUsd) * 100)} of all your gains.` : null },
  { id: "comeback", name: "Comeback Kid", char: "patch", test: (i, m) =>
    m.net > 0 && i.worstNet <= -10 && m.worstLoss >= 50 ? `${i.worstSymbol ?? "Your worst token"} lost ${p0(m.worstLoss)} of its cost, yet you're still ${sgn(m.net)} overall.` : null },
  { id: "paper", name: "Paper Millionaire", char: "bedrock", test: (i) =>
    i.unrealized >= 25 && i.unrealized >= 3 * Math.max(i.realized, 0) ? `${usd(i.unrealized)} of your profit is still unrealized${i.realized > 0 ? `, ${(i.unrealized / i.realized).toFixed(1)}x your realized gains` : ""}.` : null },
  { id: "bag", name: "Bag Holder", char: "patch", test: (i, m) =>
    m.net < 0 && i.unrealized < 0 && -i.unrealized >= 2 * Math.abs(i.realized) ? `${usd(i.unrealized)} unrealized loss still sitting in the wallet.` : null },
  { id: "dust", name: "Dust Collector", char: "yolo", test: (i) =>
    i.holdingsCount >= 6 && i.dustCount / i.holdingsCount >= 0.5 ? `${i.dustCount} of ${i.holdingsCount} holdings are worth under $1.` : null },
  { id: "architect", name: "Portfolio Architect", char: "scope", test: (i) =>
    i.pricedCount >= 8 && i.top3Pct < 50 && (i.winRatePct == null || i.winRatePct >= 50) ? `${i.pricedCount} priced holdings and your top 3 are only ${p0(i.top3Pct)}.` : null },
  { id: "rekt", name: "Rekt But Alive", char: "patch", test: (_, m) => (m.net < 0 ? `Down ${usd(m.net)} overall, but the wallet is still standing.` : null) },
];
const FALLBACK = { id: "chill", name: "Chill Holder", char: "pip" as CharId, reason: "No extreme signals, just steady holding." };

/** Up to 3 short chips describing the wallet, independent of the headline type so a wallet that fits several types keeps them all. */
function traitsOf(i: TraderInput): string[] {
  const t: string[] = [];
  if (i.solPct >= 60) t.push(`SOL ${p0(i.solPct)}`);
  if (i.stablePct >= 20) t.push(`Stables ${p0(i.stablePct)}`); else if (i.stablePct < 2 && i.totalUsd >= 50) t.push("No stables");
  if (i.topPct >= 60 && i.topSymbol && i.topSymbol.toUpperCase() !== "SOL") t.push(`${i.topSymbol} ${p0(i.topPct)}`);
  if (i.pricedCount >= 6 && i.top3Pct < 50) t.push("Diversified");
  if (i.thinCount >= 1) t.push(`Thin pools x${i.thinCount}`);
  if (i.winRatePct != null && i.tokensTraded >= 3) t.push(`Win rate ${p0(i.winRatePct)}`);
  if (i.tokensTraded >= 10) t.push(`${i.tokensTraded} tokens traded`);
  if (i.dustCount >= 3) t.push(`${i.dustCount} dust tokens`);
  if (t.length < 2 && i.tokensTraded > 0) t.push(`${i.tokensTraded} token${i.tokensTraded === 1 ? "" : "s"} traded`);
  return [...new Set(t)].slice(0, 3);
}

export function pickTrader(i: TraderInput): Trader {
  const net = i.realized + i.unrealized;
  const m: M = {
    net, sold: i.boughtUsd > 0 ? i.soldUsd / i.boughtUsd : 1, traded: i.tokensTraded,
    dustPct: i.holdingsCount > 0 ? (i.dustCount / i.holdingsCount) * 100 : 0,
    worstLoss: i.worstBoughtUsd > 0 && i.worstNet < 0 ? (-i.worstNet / i.worstBoughtUsd) * 100 : 0,
  };
  for (const d of DEFS) { const reason = d.test(i, m); if (reason) return { id: d.id, name: d.name, char: d.char, reason, traits: traitsOf(i) }; }
  return { ...FALLBACK, traits: traitsOf(i) };
}
export const TRADER_TYPES = [...DEFS.map(({ id, name, char }) => ({ id, name, char })), { id: FALLBACK.id, name: FALLBACK.name, char: FALLBACK.char }];
