"use client";
import { useEffect, useRef, useState } from "react";

/** Adds `.in` once the element scrolls into view (drives every reveal animation). */
export function useInView<T extends HTMLElement>(margin = "-12% 0px -12% 0px") {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(el); return () => io.disconnect();
  }, [margin]);
  return [ref, seen] as const;
}

export function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  return <div ref={ref} className={`reveal ${seen ? "in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}

/** Headline where plain words start dim and *marked* words light up white, word by word. */
export function Headline({ text }: { text: string }) {
  const [ref, seen] = useInView<HTMLHeadingElement>("-8% 0px -20% 0px");
  let n = 0;
  const words = text.split(/(\*[^*]+\*)/).filter(Boolean).flatMap((chunk) => {
    const em = chunk.startsWith("*"), t = em ? chunk.slice(1, -1) : chunk;
    return t.split(/(\s+)/).filter(Boolean).map((w) => (/^\s+$/.test(w) ? " " : { w, em }));
  });
  return (
    <h2 ref={ref} className={`headline ${seen ? "in" : ""}`}>
      {words.map((x, i) => typeof x === "string" ? x : <span key={i} className={x.em ? "em" : ""} style={{ transitionDelay: `${n++ * 45}ms` }}>{x.w}</span>)}
    </h2>
  );
}

export function CountUp({ to, fmt, ms = 1400 }: { to: number; fmt: (n: number) => string; ms?: number }) {
  const [ref, seen] = useInView<HTMLSpanElement>();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!seen) return; let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const u = Math.min(1, (t - t0) / ms); setV(to * (1 - Math.pow(1 - u, 4))); if (u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [seen, to, ms]);
  return <span ref={ref}>{fmt(v)}</span>;
}

export interface Sec { id: string; label: string }
export function Section({ id, n, label, headline, badge, children }: { id: string; n: number; label: string; headline: string; badge?: { icon: string; title: string; text: string }; children: React.ReactNode }) {
  return (
    <section id={id} className="sec" data-spy>
      <Reveal className="eyebrow"><i>{String(n).padStart(2, "0")}</i><span /> {label}</Reveal>
      <div className="sec-head">
        <Headline text={headline} />
        {badge && <Reveal delay={250} className="badge"><b>{badge.icon} {badge.title}</b><p>{badge.text}</p></Reveal>}
      </div>
      <div className="sec-body">{children}</div>
    </section>
  );
}

/** Fixed right-hand "In this recap" nav that tracks the section in view. */
export function ScrollSpy({ items }: { items: Sec[] }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-35% 0px -55% 0px" });
    items.forEach((s) => { const el = document.getElementById(s.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [items]);
  return (
    <nav className="spy" aria-label="In this recap">
      <small>IN THIS RECAP</small>
      {items.map((s, i) => (
        <a key={s.id} href={`#${s.id}`} className={active === s.id ? "on" : ""} onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
          <i />{String(i + 1).padStart(2, "0")} <b>{s.label}</b>
        </a>
      ))}
    </nav>
  );
}

/** Squarified treemap: returns x/y/w/h (0-100 space) for each value, in input order. */
export function treemap(vals: number[], W = 100, H = 52) {
  const total = vals.reduce((a, b) => a + b, 0) || 1, out: { x: number; y: number; w: number; h: number }[] = [];
  let x = 0, y = 0, w = W, h = H, rest = vals.map((v, i) => ({ v: (v / total) * W * H, i }));
  while (rest.length) {
    const sh = Math.min(w, h);
    const worst = (r: typeof rest) => { const s = r.reduce((a, b) => a + b.v, 0), mx = Math.max(...r.map((a) => a.v)), mn = Math.min(...r.map((a) => a.v)); return Math.max((sh * sh * mx) / (s * s), (s * s) / (sh * sh * mn)); };
    const row = [rest[0]]; let i = 1;
    while (i < rest.length && worst([...row, rest[i]]) <= worst(row)) row.push(rest[i++]);
    const s = row.reduce((a, b) => a + b.v, 0);
    if (w >= h) { const cw = s / h; let cy = y; for (const r of row) { const ch = r.v / cw; out[r.i] = { x, y: cy, w: cw, h: ch }; cy += ch; } x += cw; w -= cw; }
    else { const ch = s / w; let cx = x; for (const r of row) { const cw = r.v / ch; out[r.i] = { x: cx, y, w: cw, h: ch }; cx += cw; } y += ch; h -= ch; }
    rest = rest.slice(i);
  }
  return out;
}

export const PALETTE = ["#a3ff3c", "#14f195", "#4fd8ff", "#9945ff", "#ffb347", "#ff6b9d", "#7aa2ff", "#c3f73a", "#5eead4", "#f59e0b"];
