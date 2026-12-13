"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Card } from "@/lib/card3d/card";
import { BACKGROUNDS, CHARACTERS, FINISHES, type CardData, type CharId } from "@/lib/card3d/types";

export interface StageApi { png: (side: "front" | "back") => Promise<Blob | null>; record: (s?: number) => Promise<Blob>; }
export interface Look { char: CharId | "auto"; fin: number; theme: number; bg: (typeof BACKGROUNDS)[number] }
export const DEFAULT_LOOK: Look = { char: "auto", fin: 0, theme: 0, bg: "chrome" };
interface Props { data: CardData; look: Look; onLook?: (l: Look) => void; controls?: boolean; onRecap?: () => void }

/** The interactive 3D card: pointer parallax, flip, spin on change, character / finish / theme / background controls. */
const CardStage = forwardRef<StageApi, Props>(function CardStage({ data, look, onLook, controls = true, onRecap }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), card = useRef<Card | null>(null);
  const auto = data.trader.char;
  const { char, fin, theme, bg } = look;
  const [ready, setReady] = useState(false);
  const applied = useRef<Look | null>(null);

  useImperativeHandle(ref, () => ({ png: (s) => card.current!.png(s), record: (n) => card.current!.record(n) }), []);

  useEffect(() => {
    let dead = false, ro: ResizeObserver | null = null, vis: IntersectionObserver | null = null;
    (async () => {
      const { Card } = await import("@/lib/card3d/card");
      if (dead || !canvas.current) return;
      const c = new Card(canvas.current); card.current = c;
      await c.refresh(data, auto); c.setCharacter(look.char === "auto" ? auto : look.char); c.setFinish(look.fin); if (look.theme) c.setTheme(look.theme);
      applied.current = look; setReady(true);
      ro = new ResizeObserver(() => c.resize()); ro.observe(stage.current!);
      vis = new IntersectionObserver(([e]) => { c.visible = e.isIntersecting; }); vis.observe(stage.current!);
    })();
    return () => { dead = true; ro?.disconnect(); vis?.disconnect(); card.current?.dispose(); card.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { card.current?.refresh(data, char === "auto" ? auto : char); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // apply look changes made on the other stage (or here) to this card
  useEffect(() => {
    const c = card.current, a = applied.current; if (!c || !a) return;
    if (a.char !== look.char) c.setCharacter(look.char === "auto" ? auto : look.char);
    if (a.fin !== look.fin) c.setFinish(look.fin);
    if (a.theme !== look.theme) c.setTheme(look.theme);
    applied.current = look;
  }, [look]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (k: CharId | "auto") => onLook?.({ ...look, char: k });
  const move = (e: React.PointerEvent) => { const r = stage.current!.getBoundingClientRect(); card.current?.pointer(((e.clientX - r.left) / r.width - 0.5) * 2, -((e.clientY - r.top) / r.height - 0.5) * 2); };

  return (
    <div className={`cs ${controls ? "" : "solo"}`}>
      <div ref={stage} className={`stage bg-${bg} ${ready ? "ready" : ""}`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => card.current?.pointer(0, 0)}>
        <canvas ref={canvas} />
        {!ready && <div className="stage-load">Printing your card…</div>}
        <button className="glass flip" onClick={() => card.current?.flip()}>⟲ Flip</button>
        {onRecap && <button className="glass recapbtn" onClick={onRecap}>View full recap →</button>}
      </div>
      {controls && (
        <aside className="panel">
          <h4>Character</h4>
          <div className="chars">
            {(["auto", ...Object.keys(CHARACTERS)] as (CharId | "auto")[]).map((k) => (
              <button key={k} className={`char ${char === k ? "on" : ""}`} onClick={() => pick(k)}>
                <img src={CHARACTERS[k === "auto" ? auto : k].thumb} alt="" />{k === "auto" ? "Auto · by trader type" : <>{CHARACTERS[k].name}<small>{CHARACTERS[k].role}</small></>}
              </button>
            ))}
          </div>
          <h4>Finish</h4>
          <div className="chips">{FINISHES.map((n, i) => <button key={n} className={`chip ${fin === i ? "on" : ""}`} onClick={() => onLook?.({ ...look, fin: i })}>{n}</button>)}</div>
          <h4>Theme</h4>
          <div className="chips">{["🌙", "☀️"].map((t, i) => <button key={t} className={`chip round ${theme === i ? "on" : ""}`} aria-label={i ? "Light" : "Dark"} onClick={() => onLook?.({ ...look, theme: i })}>{t}</button>)}</div>
          <h4>Background</h4>
          <div className="chips">{BACKGROUNDS.map((b) => <button key={b} aria-label={b} className={`swatch sw-${b} ${bg === b ? "on" : ""}`} onClick={() => onLook?.({ ...look, bg: b })} />)}</div>
        </aside>
      )}
    </div>
  );
});
export default CardStage;
