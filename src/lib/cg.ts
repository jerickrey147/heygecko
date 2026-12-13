import "server-only";

const BASE = process.env.COINGECKO_API_BASE || "https://pro-api.coingecko.com/api/v3";
export const NET = "solana";

export class CgError extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}
export const hasKey = () => !!process.env.COINGECKO_API_KEY;

/** Records every API call made for one report so each figure can point to its source. */
export class Trace {
  items: { id: string; label: string; endpoint: string; cached: boolean }[] = [];
  add(label: string, endpoint: string, cached: boolean) {
    const id = `S${this.items.length + 1}`;
    this.items.push({ id, label, endpoint, cached });
    return id;
  }
}

const cache = new Map<string, { at: number; v: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
let windowStart = Date.now();
let used = 0;
const budget = () => Number(process.env.CG_MAX_CALLS_PER_HOUR) || 2500;
export const budgetLeft = () => Math.max(0, budget() - used);

async function raw(url: string, headers: Record<string, string>, tries = 2): Promise<unknown> {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (r.status === 429 && i < tries - 1) { await new Promise((s) => setTimeout(s, 1200 * (i + 1))); continue; }
    if (!r.ok) throw new CgError(r.status, `CoinGecko ${r.status} on ${new URL(url).pathname}`);
    return r.json();
  }
  throw new CgError(429, "Rate limited");
}

/** GET a CoinGecko endpoint with caching, de-duplication, an hourly budget and a source trace. */
export async function cg<T>(
  label: string, path: string, params: Record<string, string | number> = {}, trace?: Trace, ttlMs = 60_000,
): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CgError(401, "COINGECKO_API_KEY is not set");
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  const endpoint = path + (qs ? `?${qs}` : "");
  const hit = cache.get(endpoint);
  if (hit && Date.now() - hit.at < ttlMs) { trace?.add(label, endpoint, true); return hit.v as T; }
  trace?.add(label, endpoint, false);
  let p = inflight.get(endpoint) as Promise<T> | undefined;
  if (!p) {
    if (Date.now() - windowStart > 3_600_000) { windowStart = Date.now(); used = 0; }
    if (used >= budget()) throw new CgError(429, "Hourly CoinGecko call budget reached");
    used++;
    p = raw(BASE + endpoint, { "x-cg-pro-api-key": key, accept: "application/json" }).then((v) => {
      cache.set(endpoint, { at: Date.now(), v });
      if (cache.size > 500) cache.delete(cache.keys().next().value as string);
      return v as T;
    }).finally(() => inflight.delete(endpoint));
    inflight.set(endpoint, p);
  }
  return p;
}

/** Never leak the key in an error message. */
export const safeMsg = (e: unknown) =>
  String((e as Error)?.message ?? e).replaceAll(process.env.COINGECKO_API_KEY || "\u0000", "***");
