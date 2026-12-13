import type { WalletReport } from "./wallet";

/** Roast trophies: 7 tiered families (Bronze / Silver / Gold) + 1 special badge.
 *  Pure functions, no server-only imports, so it can run anywhere. Every metric comes from the wallet FACTS. */
type F = WalletReport["facts"];
export type Tier = "bronze" | "silver" | "gold" | "special";
export type Trophy = { id: string; family: string; tier: Tier; title: string; caption: string; metric: string; img: string; rank: number };
export type Family = { id: string; name: string; hint: string; tiers: { tier: Tier; title: string; caption: string }[] };

const usd0 = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const T = (id: string, tier: Tier) => `/trophies/${id}-${tier}.webp`;
const RANK: Record<Tier, number> = { bronze: 1, silver: 2, special: 2, gold: 3 };

export const FAMILIES: Family[] = [
  { id: "dust", name: "Dust Master", hint: "Hoard lots of near-zero tokens", tiers: [
    { tier: "bronze", title: "Sweeping the Floor", caption: "A few dead micro-bags cluttering the wallet." },
    { tier: "silver", title: "Sandstorm Survivor", caption: "Half the portfolio turned into unliquidatable crumbs." },
    { tier: "gold", title: "Dust Master", caption: "Turning liquidity into lint at scale." } ] },
  { id: "roundtrip", name: "Round-Tripper", hint: "Sell for exactly what you paid", tiers: [
    { tier: "bronze", title: "Charity Fee Payer", caption: "High churn with barely a scratch in PnL." },
    { tier: "silver", title: "Hamster on a Wheel", caption: "Burned hours and fees just to end right where you started." },
    { tier: "gold", title: "Round-Tripper Supreme", caption: "Moved serious volume only to donate the spread to the network." } ] },
  { id: "bagholder", name: "Bagholder", hint: "Sit on big unrealized losses", tiers: [
    { tier: "bronze", title: "Diamond Stubborn", caption: "Sitting in the red, waiting for a miracle candle." },
    { tier: "silver", title: "Exit Liquidity", caption: "Arrived right as the smart money walked out." },
    { tier: "gold", title: "Tombstone Collector", caption: "Every green candle became a long-term memorial hold." } ] },
  { id: "saboteur", name: "One-Token Saboteur", hint: "Let one token wreck the scoreboard", tiers: [
    { tier: "bronze", title: "Bad Apple", caption: "One trade noticeably bruised the scoreboard." },
    { tier: "silver", title: "Anchor Dropper", caption: "One bad pick weighed down the whole fleet." },
    { tier: "gold", title: "Single-Point Failure", caption: "One catastrophic token ruined the whole run." } ] },
  { id: "stable", name: "Stablecoin Phobic", hint: "Hold zero stablecoins", tiers: [
    { tier: "bronze", title: "Zero Safety Net", caption: "No stables in sight." },
    { tier: "silver", title: "All-In Reflex", caption: "Every dollar must be exposed to volatility, always." },
    { tier: "gold", title: "Stablecoin Allergist", caption: "Treats USDC like a contagious bug." } ] },
  { id: "coinflip", name: "Coin Flip Champion", hint: "Win about half your trades", tiers: [
    { tier: "bronze", title: "50/50 Tourist", caption: "Coin-flip accuracy with extra steps." },
    { tier: "silver", title: "Probability Merchant", caption: "Trading at random odds while paying real fees." },
    { tier: "gold", title: "Human Coin Flip", caption: "Might as well flip a quarter and save the screen time." } ] },
  { id: "fees", name: "Fee Donor", hint: "Many tiny trades, thin margins", tiers: [
    { tier: "bronze", title: "Tip Jar Regular", caption: "Generous with network and swap fees." },
    { tier: "silver", title: "Validator Patron", caption: "Funding block space one tiny swap at a time." },
    { tier: "gold", title: "Fee Philanthropist", caption: "Working overtime to subsidize everyone else's execution." } ] },
];
const SPECIAL = { id: "unrealized", name: "Unrealized Losses", title: "Unrealized Losses", caption: "It's only a paper loss until you look at the chart." };
export const SPECIAL_FAMILY = { id: SPECIAL.id, name: SPECIAL.name, hint: "Carry $50+ in paper losses" };

type Hit = { tier: Tier; metric: string } | null;
const pick = (v: number, lines: [number, Tier][]) => lines.find(([min]) => v >= min)?.[1] ?? null; // lines sorted high to low

const RULES: Record<string, (f: F) => Hit> = {
  dust: (f) => {
    if (f.holdingsCount < 6) return null;
    const p = (f.dustCount / f.holdingsCount) * 100;
    const tier = pick(p, [[60, "gold"], [30, "silver"], [15, "bronze"]]);
    return tier && { tier, metric: `${f.dustCount} of ${f.holdingsCount} holdings are dust (${p.toFixed(0)}%)` };
  },
  roundtrip: (f) => {
    if (f.boughtUsd < 50 || f.soldUsd <= 0) return null;
    const d = (Math.abs(f.boughtUsd - f.soldUsd) / f.boughtUsd) * 100;
    const tier = d <= 1 && f.boughtUsd >= 250 ? "gold" : d <= 2 && f.boughtUsd >= 100 ? "silver" : d <= 5 ? "bronze" : null;
    return tier && { tier, metric: `Bought ${usd0(f.boughtUsd)}, sold ${usd0(f.soldUsd)} (${d.toFixed(1)}% apart)` };
  },
  bagholder: (f) => {
    const loss = -(f.unrealizedUsd ?? 0);
    if (loss < 20 || f.boughtUsd <= 0) return null;
    const p = (loss / f.boughtUsd) * 100;
    const tier = pick(p, [[50, "gold"], [25, "silver"], [10, "bronze"]]);
    return tier && { tier, metric: `${usd0(loss)} unrealized loss (${p.toFixed(0)}% of what you put in)` };
  },
  saboteur: (f) => {
    if (!f.worst) return null;
    const loss = -f.worst.net;
    const tier = pick(loss, [[200, "gold"], [50, "silver"], [10, "bronze"]]);
    return tier && { tier, metric: `${f.worst.symbol} alone cost ${usd0(loss)}` };
  },
  stable: (f) => {
    if (f.totalUsd < 25) return null;
    const tier = f.stablePct < 0.05 && f.totalUsd >= 100 ? "gold" : f.stablePct < 1 ? "silver" : f.stablePct < 5 ? "bronze" : null;
    return tier && { tier, metric: `${f.stablePct.toFixed(1)}% stablecoins in a ${usd0(f.totalUsd)} wallet` };
  },
  coinflip: (f) => {
    const w = f.winRatePct, n = f.tokensTraded;
    if (w == null || !n) return null;
    const tier = w >= 48.5 && w <= 51.5 && n >= 20 ? "gold" : w >= 47 && w <= 51.5 && n >= 12 ? "silver" : w >= 45 && w <= 52 && n >= 8 ? "bronze" : null;
    return tier && { tier, metric: `${w.toFixed(0)}% win rate across ${n} tokens` };
  },
  fees: (f) => {
    const n = f.tokensTraded;
    if (!n || n < 10 || f.boughtUsd <= 0) return null;
    const avg = f.boughtUsd / n;
    const tier = n >= 40 && avg <= 20 ? "gold" : n >= 20 && avg <= 40 ? "silver" : avg <= 75 ? "bronze" : null;
    return tier && { tier, metric: `${n} tokens traded, about ${usd0(avg)} per position` };
  },
};

export function trophies(f: F): Trophy[] {
  const out: Trophy[] = [];
  for (const fam of FAMILIES) {
    const hit = RULES[fam.id](f);
    if (!hit) continue;
    const t = fam.tiers.find((x) => x.tier === hit.tier)!;
    out.push({ id: `${fam.id}-${hit.tier}`, family: fam.id, tier: hit.tier, title: t.title, caption: t.caption, metric: hit.metric, img: T(fam.id, hit.tier), rank: RANK[hit.tier] });
  }
  const loss = -(f.unrealizedUsd ?? 0);
  if (loss >= 50) out.push({ id: "unrealized-special", family: SPECIAL.id, tier: "special", title: SPECIAL.title, caption: SPECIAL.caption, metric: `${usd0(loss)} in unrealized losses`, img: T("unrealized", "special"), rank: RANK.special });
  return out.sort((a, b) => b.rank - a.rank);
}
