// Solana Action (Blink) for the token check: https://solana.com/developers/guides/advanced/actions
import { NextResponse } from "next/server";
import { resolveToken, tokenReport, type TokenReport } from "@/lib/token";
import { memoTransaction } from "@/lib/solana";
import { Trace, safeMsg } from "@/lib/cg";
import { ipOf, isAddress, limited, usd } from "@/lib/util";

export const dynamic = "force-dynamic";

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.4",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: HEADERS });
const fail = (message: string, status = 400) => json({ message }, status);

export const OPTIONS = () => new NextResponse(null, { status: 204, headers: HEADERS });

async function check(q: string): Promise<TokenReport | null> {
  const hit = await resolveToken(q, new Trace());
  return hit ? tokenReport(hit.address) : null;
}

/** Plain-language result. Token names come from the chain, so they are trimmed before being shown in a wallet. */
const state = (v: boolean | null) => (v == null ? "not reported" : v ? "LIVE" : "revoked");
function summary({ facts: f, score }: TokenReport) {
  return `Risk score ${score}/100 (higher means more warning signs). Mint authority: ${state(f.mintAuthority)}. Freeze authority: ${state(f.freezeAuthority)}.${f.honeypot ? " Flagged as a honeypot." : ""} Liquidity: ${usd(f.liquidityUsd)}. Data: CoinGecko API. Not financial advice.`;
}

export async function GET(req: Request) {
  if (limited(ipOf(req), 60)) return fail("Slow down a little.", 429);
  const url = new URL(req.url);
  const icon = `${url.origin}/brand/logo-icon.png`;
  const q = (url.searchParams.get("mint") ?? url.searchParams.get("q") ?? "").trim().slice(0, 80);
  const base = { type: "action", icon, title: "HeyGecko token check", label: "Check token" };
  const form = {
    ...base,
    description: "Paste a Solana token address to check it, then record your check on Solana as a memo. Only the network fee applies.",
    links: { actions: [{ type: "transaction", label: "Check and record", href: "/api/actions/check?mint={mint}", parameters: [{ name: "mint", label: "Token address", required: true }] }] },
  };
  if (q.length < 2) return json(form);
  try {
    const r = await check(q);
    if (!r) return json(form);
    if (r.errors.info) return fail("Security data is unavailable right now, so there is nothing reliable to record.", 502);
    return json({
      ...base,
      title: `HeyGecko check: ${r.facts.symbol.slice(0, 12)}`,
      label: "Record on Solana",
      description: `${summary(r)} "Record" signs a memo of this check. It moves no tokens; only the network fee applies.`,
      links: { actions: [{ type: "transaction", label: "Record this check on Solana", href: `/api/actions/check?mint=${r.facts.address}` }] },
    });
  } catch (e) {
    return fail(safeMsg(e), 502);
  }
}

export async function POST(req: Request) {
  if (limited(ipOf(req), 60)) return fail("Slow down a little.", 429);
  const mint = (new URL(req.url).searchParams.get("mint") ?? "").trim();
  const account = String((await req.json().catch(() => null))?.account ?? "");
  if (!isAddress(mint)) return fail("Enter a Solana token address.");
  if (!isAddress(account)) return fail("Connect a Solana wallet first.");
  try {
    const r = await check(mint);
    if (!r) return fail("No Solana token found.", 404);
    if (r.errors.info) return fail("Security data is unavailable right now, so there is nothing reliable to record.", 502);
    // Address, score and date only: nothing written by a token's creator goes on-chain.
    const memo = `HeyGecko check | ${mint} | risk ${r.score}/100 | ${new Date().toISOString().slice(0, 10)}`;
    return json({ type: "transaction", transaction: await memoTransaction(account, memo), message: summary(r) });
  } catch (e) {
    return fail(safeMsg(e), 502);
  }
}
