import { NextResponse } from "next/server";
import { ipOf, limited } from "@/lib/util";
export const dynamic = "force-dynamic";
import { walletReport } from "@/lib/wallet";
import { roast, walletRead } from "@/lib/writers";
import { isAddress } from "@/lib/util";
import { safeMsg } from "@/lib/cg";
import { trophies } from "@/lib/trophies";

// GET /api/wallet?address=...&mode=recap|roast
export async function GET(req: Request) {
  if (limited(ipOf(req), 20)) return NextResponse.json({ error: "Slow down a little." }, { status: 429 });
  const u = new URL(req.url);
  const address = (u.searchParams.get("address") ?? "").trim();
  const mode = u.searchParams.get("mode") === "roast" ? "roast" : "recap";
  if (!isAddress(address)) return NextResponse.json({ error: "That doesn’t look like a Solana address." }, { status: 400 });
  try {
    const r = await walletReport(address);
    if (mode === "roast") {
      const won = trophies(r.facts);
      return NextResponse.json({ ...r, trophies: won, write: await roast(r, won) });
    }
    return NextResponse.json({ ...r, write: await walletRead(r) });
  } catch (e) {
    return NextResponse.json({ error: safeMsg(e) }, { status: 502 });
  }
}
