export const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isAddress = (s: string) => B58.test(s.trim());
export const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};
export function usd(v: number | null | undefined, compact = true): string {
  if (v == null) return "n/a";
  if (v < 0) return "-" + usd(-v, compact);
  const a = Math.abs(v);
  if (a >= 1e9 && compact) return `$${(v / 1e9).toFixed(2)}B`;
  if (a >= 1e6 && compact) return `$${(v / 1e6).toFixed(2)}M`;
  if (a >= 1e4 && compact) return `$${(v / 1e3).toFixed(1)}K`;
  if (a >= 1) return `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (a === 0) return "$0";
  return `$${v.toPrecision(3)}`;
}
export const pct = (v: number | null | undefined, d = 1) => (v == null ? "n/a" : `${v > 0 ? "+" : ""}${v.toFixed(d)}%`);
export const short = (a: string) => (a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);

// tiny in-memory per-IP limiter (per server instance)
const hits = new Map<string, number[]>();
export function limited(ip: string, max = 30, windowMs = 60_000) {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 2000) hits.clear();
  return arr.length > max;
}
export const ipOf = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
