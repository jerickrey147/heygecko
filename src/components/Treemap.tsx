"use client";
import { PALETTE, treemap, useInView } from "@/components/Story";
import { usd } from "@/lib/util";

/** Holdings below this share of the wallet are listed under the chart: a tile that small cannot be drawn or read. */
const MIN_SHARE = 0.06;
const pct = (share: number) => (share < 0.001 ? "<0.1%" : `${(share * 100).toFixed(share < 0.1 ? 1 : 0)}%`);

export default function Treemap({ hs, total }: { hs: { symbol: string; value: number }[]; total: number }) {
  const top = hs.slice(0, 9), rest = hs.slice(9), restV = rest.reduce((s, h) => s + h.value, 0);
  const all = [...top.map((h) => ({ s: h.symbol, v: h.value })), ...(restV > 0 ? [{ s: `${rest.length} more`, v: restV }] : [])]
    .filter((t) => t.v > 0)
    .map((t, i) => ({ ...t, c: PALETTE[i % 10], share: t.v / (total || 1) }));
  // In an evenly spread wallet every share is small, so the cut-off also scales with the biggest holding.
  const cut = Math.min(MIN_SHARE, Math.max(...all.map((t) => t.share), 0) / 2);
  const tiles = all.filter((t) => t.share >= cut), small = all.filter((t) => t.share < cut);
  const rects = treemap(tiles.map((t) => t.v));
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div ref={ref}>
      <div className={`tm ${seen ? "in" : ""}`}>
        {tiles.map((t, i) => { const r = rects[i]; return (
          <div key={i} className="tm-t" style={{ left: `${r.x}%`, top: `${(r.y / 52) * 100}%`, width: `${r.w}%`, height: `${(r.h / 52) * 100}%`, transitionDelay: `${i * 80}ms`, ["--c" as string]: t.c }}>
            <div title={`${t.s}: ${pct(t.share)}, ${usd(t.v)}`}><b>{t.s}</b><strong>{pct(t.share)}</strong><span>{usd(t.v)}</span></div>
          </div>); })}
      </div>
      {small.length > 0 && (
        <ul className="tm-small" aria-label="Smaller holdings">
          {small.map((t, i) => <li key={i} style={{ ["--c" as string]: t.c }}><b>{t.s}</b> {pct(t.share)} <span>{usd(t.v)}</span></li>)}
        </ul>
      )}
    </div>
  );
}
