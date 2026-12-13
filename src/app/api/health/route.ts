import { NextResponse } from "next/server";
import { ipOf, limited } from "@/lib/util";
export const dynamic = "force-dynamic";
import { budgetLeft, cg, hasKey } from "@/lib/cg";
import { hasGemini } from "@/lib/gemini";

export async function GET() {
  let coingecko = false;
  if (hasKey()) { try { await cg("ping", "/ping", {}, undefined, 60_000); coingecko = true; } catch {} }
  return NextResponse.json({ ok: coingecko, coingecko, gemini: hasGemini(), callBudgetLeft: budgetLeft() });
}
