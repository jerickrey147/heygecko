"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CheckCircle2, ChevronDown, Info, TriangleAlert, X } from "lucide-react";

/* ---------- Image trail (landing page) ---------- */
const N = 9;
type Pic = { id: number; n: number; x: number; y: number; r: number; out?: boolean };
export function ImageTrail() {
  const [items, setItems] = useState<Pic[]>([]);
  const s = useRef({ id: 0, next: 0, lx: -999, ly: -999 });
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const GAP = 95, MAX = 5;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || innerWidth < 820) return; // desktop-only effect: on phones (or a narrow emulated window) the pictures just pile up on top of the content
      const t = s.current;
      if (Math.hypot(e.clientX - t.lx, e.clientY - t.ly) < GAP) return;
      t.lx = e.clientX; t.ly = e.clientY;
      const pic: Pic = { id: t.id++, n: t.next, x: e.clientX, y: e.clientY, r: Math.random() * 24 - 12 };
      t.next = (t.next + 1) % N; // 1..9 then loops back to 1
      setItems((cur) => {
        const next = [...cur, pic];
        const live = next.filter((p) => !p.out);
        if (live.length > MAX) { // window slides: 1-5 -> 2-6 -> ... -> 9,1,2,3,4
          const oldest = live[0].id;
          setTimeout(() => setItems((c) => c.filter((p) => p.id !== oldest)), 450);
          return next.map((p) => (p.id === oldest ? { ...p, out: true } : p));
        }
        return next;
      });
    };
    addEventListener("pointermove", move);
    return () => removeEventListener("pointermove", move);
  }, []);
  return (
    <div className="trail" aria-hidden>
      {items.map((p) => (
        <img key={p.id} src={`/trail/gecko${p.n + 1}.webp`} alt="" draggable={false} className={p.out ? "out" : ""}
          style={{ left: p.x, top: p.y, ["--r" as string]: `${p.r}deg` }} />
      ))}
    </div>
  );
}

/* ---------- Draggable sticker ---------- */
export function Sticker({ src = "/trail/gecko3.webp", size = 150 }: { src?: string; size?: number }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [rot, setRot] = useState(-8); const [drag, setDrag] = useState(false);
  const o = useRef({ dx: 0, dy: 0, lx: 0 });
  useEffect(() => { setPos({ x: 24, y: Math.max(120, innerHeight - size - 130) }); }, [size]);
  if (!pos) return null;
  return <img src={src} alt="Drag me" draggable={false} className={`sticker ${drag ? "drag" : ""}`} title="Drag me!"
    style={{ left: pos.x, top: pos.y, width: size, transform: `rotate(${rot}deg) scale(${drag ? 1.08 : 1})` }}
    onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); o.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, lx: e.clientX }; setDrag(true); }}
    onPointerMove={(e) => { if (!drag) return; const vx = e.clientX - o.current.lx; o.current.lx = e.clientX;
      setPos({ x: Math.min(innerWidth - size * 0.6, Math.max(-size * 0.4, e.clientX - o.current.dx)), y: Math.min(innerHeight - size * 0.6, Math.max(60, e.clientY - o.current.dy)) });
      setRot((r) => r + (Math.max(-25, Math.min(25, vx * 1.6)) - r) * 0.25); }}
    onPointerUp={() => { setDrag(false); setRot(-8 + Math.random() * 16); }} />;
}

/* ---------- Text effects ---------- */
export function Pop({ value }: { value: string }) {
  return <span key={value} className="pop" aria-label={value}>{[...value].map((c, i) => <span key={i} aria-hidden style={{ animationDelay: `${i * 35}ms` }}>{c}</span>)}</span>;
}
export function Swap({ text }: { text: string }) {
  const [s, set] = useState({ cur: text, prev: "" });
  useEffect(() => { if (text === s.cur) return; set({ cur: text, prev: s.cur }); const t = setTimeout(() => set((x) => ({ ...x, prev: "" })), 380); return () => clearTimeout(t); }, [text]); // eslint-disable-line
  return <span className="swap">{s.prev && <span key={"p" + s.prev} className="o">{s.prev}</span>}<span key={s.cur} className={s.prev ? "i" : ""}>{s.cur}</span></span>;
}
export function TextReveal({ text, as: T = "h1" }: { text: string; as?: "h1" | "h2" | "p" }) {
  return <T className="tr" aria-label={text}>{text.split(" ").map((w, i) => <span key={i} className="w" aria-hidden><span style={{ animationDelay: `${i * 70}ms` }}>{w}&nbsp;</span></span>)}</T>;
}
export function IconSwap({ on, a, b }: { on: boolean; a: React.ReactNode; b: React.ReactNode }) {
  return <span className={`iswap ${on ? "on" : ""}`}><span className="a">{a}</span><span className="b">{b}</span></span>;
}
export function AnimCheck({ size = 22 }: { size?: number }) {
  return <svg className="acheck" width={size} height={size} viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" /><path d="M7 12.5l3.2 3.2L17 9" /></svg>;
}

/* ---------- Toasts ---------- */
type T = { id: number; kind: "success" | "error" | "info"; msg: string; out?: boolean };
const TC = createContext<(kind: T["kind"], msg: string) => void>(() => {});
export const useToast = () => useContext(TC);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<T[]>([]); const id = useRef(0);
  const close = useCallback((i: number) => { setList((l) => l.map((t) => (t.id === i ? { ...t, out: true } : t))); setTimeout(() => setList((l) => l.filter((t) => t.id !== i)), 380); }, []);
  const push = useCallback((kind: T["kind"], msg: string) => { const i = id.current++; setList((l) => [...l.slice(-2), { id: i, kind, msg }]); setTimeout(() => close(i), 3800); }, [close]);
  return <TC.Provider value={push}>{children}
    <div className="toasts" role="status" aria-live="polite">{list.map((t) => (
      <div key={t.id} className={`toast ${t.kind} ${t.out ? "out" : ""}`}>
        {t.kind === "success" ? <AnimCheck /> : t.kind === "error" ? <TriangleAlert size={20} /> : <Info size={20} />}
        <span>{t.msg}</span><button aria-label="Dismiss" onClick={() => close(t.id)}><X size={16} /></button><i />
      </div>))}</div></TC.Provider>;
}

/* ---------- Checkbox, learn more ---------- */
export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <label className="cbx"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <svg viewBox="0 0 22 22" aria-hidden><rect x="1.5" y="1.5" width="19" height="19" rx="6" /><path d="M6 11.5l3.4 3.4L16 8" /></svg><Swap text={label} /></label>;
}
export function LearnMore({ href, children, external }: { href: string; children: React.ReactNode; external?: boolean }) {
  const inner = <><span className="lm-t">{children}</span><span className="lm-a"><ArrowRight size={16} /><ArrowRight size={16} /></span></>;
  return external ? <a className="lm" href={href} target="_blank" rel="noreferrer">{inner}</a> : <Link className="lm" href={href}>{inner}</Link>;
}

/* ---------- Input with dissolve-clear ---------- */
export function ClearInput({ value, onChange, onClear, ...rest }: { value: string; onChange: (v: string) => void; onClear: () => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [gone, setGone] = useState("");
  const clear = () => { setGone(value); setTimeout(() => { onClear(); setGone(""); }, 650); };
  return <div className={`ci ${gone ? "melt" : ""}`}>
    <input {...rest} value={gone ? "" : value} onChange={(e) => onChange(e.target.value)} />
    {gone && <span className="dslv" aria-hidden>{[...gone].map((c, i) => <span key={i} style={{ animationDelay: `${(i * 17) % 260}ms`, ["--dx" as string]: `${(i * 37) % 30 - 15}px`, ["--dy" as string]: `${-10 - (i * 13) % 26}px` }}>{c}</span>)}</span>}
    {value && !gone && <button type="button" className="ci-x" aria-label="Clear" onClick={clear}><X size={16} /></button>}
  </div>;
}

/* ---------- Skeleton ---------- */
export function Skeleton() {
  return <div className="sk" aria-busy aria-label="Loading"><div className="card"><i className="org w40" /><i className="org w90" /><i className="org w70" /></div>
    <div className="stats">{[0, 1, 2, 3].map((i) => <i key={i} className="org stat-sk" style={{ animationDelay: `${i * -1.3}s` }} />)}</div><div className="card"><i className="org w60" /><i className="org w90" /></div></div>;
}

/* ---------- Avatar group + card stack ---------- */
export function AvatarGroup() {
  return <div className="avs">{[1, 2, 3, 4, 5, 6].map((n) => <img key={n} src={`/trail/gecko${n}.webp`} alt="Gecko" style={{ ["--i" as string]: n }} />)}<span className="avs-n">+3</span></div>;
}
export function CardStack({ cards }: { cards: { img: string; label: string; sub?: string; accent?: string }[] }) {
  // Phones and narrow screens show one deck: tapping sends the top card to the back. Wider screens keep the hover fan (see fx.css).
  const [{ top, sent }, setDeck] = useState({ top: 0, sent: -1 });
  const n = cards.length;
  const next = () => setDeck((d) => ({ top: (d.top + 1) % n, sent: d.top }));
  return <>
    <div className="stack" onClick={next}>{cards.map((c, i) => (
      <figure key={c.img} className={i === sent && i !== top ? "sent" : undefined}
        style={{ ["--i" as string]: i, ["--n" as string]: n, ["--p" as string]: (i - top + n) % n, ...(c.accent ? { ["--c" as string]: c.accent } : {}) }}>
        <img src={c.img} alt={c.label} draggable={false} decoding="async" /><figcaption>{c.label}{c.sub && <small>{c.sub}</small>}</figcaption></figure>))}</div>
    <div className="stack-dots">{cards.map((c, i) => (
      <button key={c.img} type="button" aria-label={`Show ${c.label}`} aria-current={i === top} style={c.accent ? { ["--c" as string]: c.accent } : undefined}
        onClick={() => setDeck({ top: i, sent: -1 })} />))}</div>
  </>;
}

/* ---------- Dropdown that morphs out of its button ---------- */
export function MorphMenu({ label, items, path }: { label: string; items: { href: string; label: string; icon: React.ReactNode }[]; path: string }) {
  const [open, setOpen] = useState(false); const list = useRef<HTMLDivElement>(null); const root = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { if (!open) return; const d = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false); const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("mousedown", d); addEventListener("keydown", k); return () => { removeEventListener("mousedown", d); removeEventListener("keydown", k); }; }, [open]);
  return <div className="dd" ref={root}><div className={`dd-box ${open ? "open" : ""}`} style={{ ["--h" as string]: `${(list.current?.scrollHeight ?? 160) + 44}px` }}>
    <button className="dd-b" aria-expanded={open} onClick={() => setOpen(!open)}>{label}<ChevronDown size={16} /></button>
    <div className="dd-l" ref={list}>{items.map((it, i) => <Link key={it.href} href={it.href} tabIndex={open ? 0 : -1} className={path === it.href ? "on" : ""} style={{ transitionDelay: open ? `${80 + i * 45}ms` : "0ms" }}>{it.icon}{it.label}</Link>)}</div></div></div>;
}

export { Check, CheckCircle2 };
