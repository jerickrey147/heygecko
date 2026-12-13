import "server-only";
import { gemini } from "./gemini";
import { ungrounded } from "./ground";
import { pct, usd } from "./util";
import type { TokenReport } from "./token";
import type { WalletReport } from "./wallet";
import type { Trophy } from "./trophies";
import type { MarketUpdate } from "./update";

const RULES = `You are HeyGecko, a friendly gecko analyst for Solana. STRICT RULES:
- Use ONLY the numbers in the FACTS JSON. Never invent or estimate a figure, price, date or reason.
- If something is missing from the FACTS, say it is unavailable instead of guessing.
- Cite sources inline like [S1] when a fact has a "src" or when the section names a source id.
- Never give financial advice or tell the user to buy or sell. Plain language, no hype.`;

async function guard(text: string | null, facts: unknown) {
  // Text with a figure we can't match to the data is never shown: the caller falls back to the rules engine.
  if (!text) return null;
  const bad = ungrounded(text, facts);
  if (bad.length) { console.warn("Gemini text rejected, unmatched figures:", bad.join(", ")); return null; }
  return { text };
}

export async function tokenMemo(r: TokenReport) {
  const f = r.facts;
  const payload = { facts: f, flags: r.flags, riskScore: r.score, topPools: r.pools.slice(0, 3), insights: r.insights, sources: r.sources.map((s) => `${s.id}=${s.label}`) };
  const out = await guard(await gemini(RULES, `Write a due-diligence memo for ${f.name} (${f.symbol}) in 4 short sections with bold headings: **Snapshot**, **Safety**, **Holders & liquidity**, **Bottom line**. Max 190 words. Cite sources like [S2].\nFACTS:\n${JSON.stringify(payload)}`), payload);
  if (out) return { ...out, by: "gemini" as const };
  const hi = r.flags.filter((x) => x.level === "high").map((x) => x.title);
  return {
    by: "rules" as const,
    text: `**Snapshot**\n${f.name} (${f.symbol}) trades at ${usd(f.priceUsd)} with ${usd(f.marketCapUsd)} market cap, ${usd(f.liquidityUsd)} liquidity and ${usd(f.volume24h)} 24h volume. 24h ${pct(f.change24h)}, 7d ${pct(f.change7d)}, 30d ${pct(f.change30d)}.\n\n**Safety**\n${r.flags.length ? r.flags.map((x) => `${x.title}.`).join(" ") : "Security data unavailable."}\n\n**Holders & liquidity**\n${f.top10Pct != null ? `The top 10 holders own ${f.top10Pct.toFixed(1)}%.` : "Holder data unavailable."} ${f.holderCount ? `${f.holderCount.toLocaleString("en-US")} holders in total.` : ""}\n\n**Bottom line**\nRisk score ${r.score}/100. ${hi.length ? `Main concerns: ${hi.join("; ")}.` : "No high-severity flags found in the data."} This is data, not advice.`,
  };
}

export async function roast(r: WalletReport, won: Trophy[] = []) {
  const f = r.facts;
  const badges = won.slice(0, 2).map((t) => ({ tier: t.tier, title: t.title, because: t.metric }));
  const payload = { ...f, top: f.top.map(({ symbol, value, pct: p, change24h }) => ({ symbol, value, pct: p, change24h })), trophies: badges };
  const trophyRule = badges.length ? `\nThe wallet earned trophies (see FACTS.trophies). Name the top one in the roast exactly as written, with its tier, like "Gold: Dust Master", and tease it using only its "because" numbers.` : "";
  const out = await guard(await gemini(RULES + trophyRule + "\nTone: playful, witty gecko roast of the PORTFOLIO only. Never insult the person, never be hateful. 90 to 130 words, end with one genuinely useful tip.", `Roast this wallet.\nFACTS:\n${JSON.stringify(payload)}`, 0.9), payload);
  if (out) return { ...out, by: "gemini" as const };
  const l: string[] = [];
  if (badges[0]) l.push(`Trophy unlocked: ${badges[0].tier.toUpperCase()} · ${badges[0].title}. ${badges[0].because}.`);
  if (f.topPct > 60) l.push(`${f.topPct.toFixed(0)}% of your wallet is ${f.topSymbol}. That isn't a portfolio, that's a personality.`);
  else l.push(`${usd(f.totalUsd)} across ${f.holdingsCount} holdings. Diversified, or just indecisive?`);
  if (f.dustCount > 3) l.push(`${f.dustCount} tokens worth under a dollar each. Your wallet is a junk drawer.`);
  if (f.stablePct < 5) l.push(`Stablecoins: ${f.stablePct.toFixed(1)}%. Bold to have no parachute.`);
  if (f.winRatePct != null) l.push(`Win rate ${f.winRatePct.toFixed(0)}% over ${f.tokensTraded} tokens. ${f.winRatePct < 40 ? "The gecko felt that." : "Respectable, annoyingly."}`);
  l.push("Tip: keep a stablecoin cushion and skim off the dust. 🦎");
  return { by: "rules" as const, text: l.join(" ") };
}

export async function walletRead(r: WalletReport) {
  const f = r.facts;
  const out = await guard(await gemini(RULES, `Write a 70 to 100 word recap of this wallet: size, concentration, 24h move, and PnL if present.\nFACTS:\n${JSON.stringify(f)}`), f);
  if (out) return { ...out, by: "gemini" as const };
  return { by: "rules" as const, text: `Wallet value ${usd(f.totalUsd)} over ${f.holdingsCount} holdings. ${f.topSymbol ?? "Top token"} is ${f.topPct.toFixed(1)}% of value, stablecoins ${f.stablePct.toFixed(1)}%. 24h move ${usd(f.dayMoveUsd)} (${pct(f.dayMovePct)}). ${f.realizedUsd != null ? `Realized PnL ${usd(f.realizedUsd)}, unrealized ${usd(f.unrealizedUsd)}.` : "PnL unavailable."}` };
}

export async function newsScript(m: MarketUpdate) {
  const f = m.facts;
  const out = await guard(await gemini(RULES + "\nTone: upbeat news anchor. Never explain a move unless a CoinGecko insight in FACTS says why; attribute it as CoinGecko's commentary.", `Write "Today's Update" for Solana: 3 short bullets then a one-line outlook-free sign-off. Max 150 words.\nFACTS:\n${JSON.stringify(f)}\nSources: ${m.sources.map((s) => `${s.id}=${s.label}`).join(", ")}`), f);
  if (out) return { ...out, by: "gemini" as const };
  const t = f.topMover;
  return { by: "rules" as const, text: `• SOL is ${usd(f.sol.usd)} (${pct(f.sol.change24h)} in 24h).\n• Biggest trending mover: ${t ? `${t.name} at ${pct(t.change24)} in 24h with ${usd(t.liquidity)} liquidity` : "n/a"}.\n• ${f.newPools.length} new pools above $5K liquidity; always check mint authority first.\nThat's the update. Stay curious, not reckless. 🦎` };
}
