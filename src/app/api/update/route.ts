import { NextResponse } from "next/server";
import { ipOf, limited } from "@/lib/util";
export const dynamic = "force-dynamic";
import { marketUpdate } from "@/lib/update";
import { newsScript } from "@/lib/writers";
import { safeMsg } from "@/lib/cg";

export async function GET(req: Request) {
  if (limited(ipOf(req), 20)) return NextResponse.json({ error: "Slow down a little." }, { status: 429 });
  try {
    const m = await marketUpdate();
    return NextResponse.json({ ...m, write: await newsScript(m) });
  } catch (e) {
    return NextResponse.json({ error: safeMsg(e) }, { status: 502 });
  }
}
