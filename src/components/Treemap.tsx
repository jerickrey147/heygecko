"use client";
import { useEffect, useState } from "react";
import { PALETTE, treemap, useInView } from "@/components/Story";
import { usd } from "@/lib/util";

const MAX_NAMED = 6;      // tiles with their own name
const SMALL = 0.04;       // shares below this are grouped into "N more"
const pct = (s: number) => (s < 0.001 ? "<0.1%" : `${(s * 100).toFixed(s < 0.02 ? 1 : 0)}%`);

type Holding = { symbol: string; value: number; image?: string | null };

export default function Treemap({ hs, total }: { hs: Holding[]; total: number }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 500));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  const sorted = hs.filter((h) => h.value > 0).sort((a, b) => b.value - a.value);
  let named = sorted.filter((h, i) => i < MAX_NAMED && (i < 2 || h.value / (total || 1) >= SMALL)).length;
  if (sorted.length - named === 1) named++; // a single leftover keeps its name
  const rest = sorted.slice(named), restV = rest.reduce((s, h) => s + h.value, 0);
  const tiles = [
    ...sorted.slice(0, named).map((h, i) => ({ s: h.symbol, v: h.value, img: h.image, c: PALETTE[i % 10], more: false })),
    ...(rest.length ? [{ s: `${rest.length} more`, v: restV, img: null, c: "#7d8a84", more: true }] : []),
  ];
  // Every tile gets at least this much of the chart so it stays readable. The labels show the true share.
  const floor = narrow ? 0.18 : 0.09;
  const H = narrow ? 90 : 52;
  const rects = treemap(tiles.map((t) => Math.max(t.v / (total || 1), floor)), 100, H);

  return (
    <div ref={ref} className={`tm ${seen ? "in" : ""}`} style={{ aspectRatio: `100 / ${H}` }}>
      {tiles.map((t, i) => { const r = rects[i]; const share = t.v / (total || 1); return (
        <div key={i} className={`tm-t ${t.more ? "more" : ""}`} style={{ left: `${r.x}%`, top: `${(r.y / H) * 100}%`, width: `${r.w}%`, height: `${(r.h / H) * 100}%`, transitionDelay: `${i * 80}ms`, ["--c" as string]: t.c }}>
          <div title={`${t.s}: ${pct(share)}, ${usd(t.v)}`}>
            <b>
              {!t.more && <i>{t.s.slice(0, 1)}{t.img && <img src={t.img} alt="" onError={(e) => e.currentTarget.remove()} />}</i>}
              <em>{t.s}</em>
            </b>
            <strong>{pct(share)}</strong><span>{usd(t.v)}</span>
          </div>
        </div>); })}
    </div>
  );
}
