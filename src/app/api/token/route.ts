import { NextResponse } from "next/server";
import { ipOf, limited } from "@/lib/util";
export const dynamic = "force-dynamic";
import { resolveToken, tokenReport } from "@/lib/token";
import { tokenMemo } from "@/lib/writers";
import { Trace, safeMsg } from "@/lib/cg";

// GET /api/token?q=<address | ticker | name>
export async function GET(req: Request) {
  if (limited(ipOf(req), 15)) return NextResponse.json({ error: "Slow down a little." }, { status: 429 });
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ error: "Enter a token address or ticker." }, { status: 400 });
  try {
    const hit = await resolveToken(q, new Trace());
    if (!hit) return NextResponse.json({ error: `No Solana token found for “${q}”.` }, { status: 404 });
    const r = await tokenReport(hit.address);
    const memo = await tokenMemo(r);
    return NextResponse.json({ ...r, memo, resolvedVia: hit.via });
  } catch (e) {
    return NextResponse.json({ error: safeMsg(e) }, { status: 502 });
  }
}
