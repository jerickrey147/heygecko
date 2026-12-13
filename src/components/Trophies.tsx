"use client";
import { useState } from "react";
import { Download, Lock, Share2, Trophy as TrophyIcon } from "lucide-react";
import { FAMILIES, SPECIAL_FAMILY, type Trophy } from "@/lib/trophies";
import { useToast } from "./fx/Fx";

const TIER_LABEL = { bronze: "Bronze", silver: "Silver", gold: "Gold", special: "Special" } as const;
const TIER_COLOR = { bronze: "#e0903f", silver: "#d5dde8", gold: "#ffd84a", special: "#ff5a8a" } as const;

/** The featured trophy: big art + title + the stat that earned it + share/save. */
export function TrophyHero({ t, wallet }: { t: Trophy; wallet: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const share = () => {
    const text = `I just unlocked ${TIER_LABEL[t.tier].toUpperCase()}: "${t.title}" on HeyGecko 🦎🏆\n${t.metric}\nGet your wallet roasted:`;
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(location.origin + "/roast")}`, "_blank", "noopener");
  };
  const save = async () => {
    setBusy(true);
    try { await saveCard(t, wallet); toast("success", "Trophy card saved"); } catch { toast("error", "Couldn’t make the card, try again"); } finally { setBusy(false); }
  };
  return (
    <section className={`card trophy-hero tier-${t.tier}`} key={t.id} aria-label={`${TIER_LABEL[t.tier]} trophy: ${t.title}`}>
      <div className="th-art"><img src={t.img} alt={t.title} /><i className="th-shine" /></div>
      <div className="th-info">
        <span className="th-eyebrow"><TrophyIcon size={15} /> Trophy unlocked</span>
        <span className="th-tier" style={{ ["--tc" as string]: TIER_COLOR[t.tier] }}>{TIER_LABEL[t.tier]}</span>
        <h2>{t.title}</h2>
        <p className="th-cap">{t.caption}</p>
        <p className="th-metric">{t.metric}</p>
        <div className="actions">
          <button className="btn" onClick={share}><Share2 size={16} style={{ verticalAlign: -2, marginRight: 6 }} />Share on X</button>
          <button className="btn ghost" onClick={save} disabled={busy}><Download size={16} style={{ verticalAlign: -2, marginRight: 6 }} />{busy ? "Making…" : "Save card"}</button>
        </div>
      </div>
    </section>
  );
}

/** Collection: unlocked trophies are tappable (feature one), the rest stay locked with a hint. */
export function TrophyShelf({ won, active, onPick }: { won: Trophy[]; active: string; onPick: (id: string) => void }) {
  const byFam = new Map(won.map((t) => [t.family, t]));
  const fams = [...FAMILIES.map((f) => ({ id: f.id, name: f.name, hint: f.hint })), SPECIAL_FAMILY];
  return (
    <section className="card shelf" aria-label="Trophy shelf">
      <h3><TrophyIcon size={18} style={{ verticalAlign: -3, marginRight: 6, color: "var(--lime)" }} />Trophy shelf <span className="muted">· {won.length} of {fams.length} unlocked</span></h3>
      <div className="shelf-grid">
        {fams.map((f) => {
          const t = byFam.get(f.id);
          return t ? (
            <button key={f.id} className={`shelf-t tier-${t.tier} ${active === t.id ? "on" : ""}`} onClick={() => { onPick(t.id); scrollTo({ top: 0, behavior: "smooth" }); }} aria-label={`${TIER_LABEL[t.tier]} ${t.title}. Tap to feature.`}>
              <img src={t.img} alt="" loading="lazy" />
              <span className="st-tier" style={{ ["--tc" as string]: TIER_COLOR[t.tier] }}>{TIER_LABEL[t.tier]}</span>
              <b>{t.title}</b>
            </button>
          ) : (
            <div key={f.id} className="shelf-t locked" aria-label={`Locked: ${f.name}`}>
              <div className="lk"><Lock size={26} /></div>
              <span className="st-tier">Locked</span>
              <b>{f.name}</b><small>{f.hint}</small>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---- share image (canvas, 1080x1350) ---- */
function wrap(c: CanvasRenderingContext2D, text: string, w: number) {
  const lines: string[] = []; let cur = "";
  for (const word of text.split(" ")) { const nx = cur ? cur + " " + word : word; if (c.measureText(nx).width > w && cur) { lines.push(cur); cur = word; } else cur = nx; }
  if (cur) lines.push(cur); return lines;
}
async function saveCard(t: Trophy, wallet: string) {
  const W = 1080, H = 1350, col = TIER_COLOR[t.tier];
  await Promise.all(['700 80px "Fredoka Variable"', '600 30px "Fredoka Variable"', '500 40px "Inter Variable"'].map((f) => document.fonts.load(f).catch(() => null)));
  const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [img, logo, cg] = await Promise.all([load(t.img), load("/brand/logo.webp"), load("/brand/cgapi-lockup.svg")]);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d")!;
  c.fillStyle = "#02110f"; c.fillRect(0, 0, W, H);
  const s = Math.max(W / img.width, H / img.height); // cover, anchored to the top so the gecko's face stays in frame
  c.drawImage(img, (W - img.width * s) / 2, 0, img.width * s, img.height * s);
  const g = c.createLinearGradient(0, H * 0.42, 0, H); g.addColorStop(0, "rgba(2,17,15,0)"); g.addColorStop(0.55, "rgba(2,17,15,.88)"); g.addColorStop(1, "rgba(2,17,15,.97)");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.lineWidth = 14; c.strokeStyle = col; c.strokeRect(7, 7, W - 14, H - 14);
  // tier pill
  c.font = '700 40px "Fredoka Variable", sans-serif'; const label = TIER_LABEL[t.tier].toUpperCase(); const pw = c.measureText(label).width + 56;
  c.fillStyle = col; c.beginPath(); c.roundRect(64, 836, pw, 66, 33); c.fill();
  c.fillStyle = "#06210f"; c.textBaseline = "middle"; c.fillText(label, 92, 870);
  c.textBaseline = "alphabetic"; c.fillStyle = "#fff"; c.font = '700 104px "Fredoka Variable", sans-serif';
  let y = 1010; for (const l of wrap(c, t.title, W - 128)) { c.fillText(l, 64, y); y += 112; }
  c.font = '500 38px "Inter Variable", system-ui, sans-serif'; c.fillStyle = "#cfe9d8"; y -= 38;
  for (const l of wrap(c, t.metric, W - 128)) { c.fillText(l, 64, y); y += 50; }
  // footer: HeyGecko logo (logo.webp has transparent padding, so crop to its visible area) + product name + wallet
  const LX = 120, LY = 47, LW = 1241, LH = 246, lh = 66, lw = (LW / LH) * lh, ly = H - 50 - lh;
  c.drawImage(logo, LX, LY, LW, LH, 64, ly, lw, lh);
  c.textBaseline = "middle"; c.font = '600 30px "Fredoka Variable", sans-serif'; c.fillStyle = "#cfe9d8"; c.fillText("· Roast My Wallet", 64 + lw + 20, ly + lh / 2 + 2);
  if (wallet) { c.textAlign = "right"; c.fillStyle = "#8fbba0"; c.font = '500 30px "Inter Variable", sans-serif'; c.fillText(wallet, W - 64, ly + lh / 2 + 2); c.textAlign = "left"; }
  // top right: "Powered by" + official CoinGecko API lockup (white wordmark + green API tag, made for dark backgrounds)
  const ch = 46, cw = (1000 / 182) * ch, pad = 22; c.font = '600 26px "Fredoka Variable", sans-serif';
  const pb = "Powered by", pbw = c.measureText(pb).width, bw = pad + pbw + 16 + cw + pad, bh = ch + 36, bx = W - 56 - bw, by = 44;
  c.fillStyle = "rgba(2,17,15,.72)"; c.beginPath(); c.roundRect(bx, by, bw, bh, bh / 2); c.fill();
  c.lineWidth = 2; c.strokeStyle = "rgba(255,255,255,.14)"; c.stroke();
  c.fillStyle = "#cfe9d8"; c.fillText(pb, bx + pad, by + bh / 2 + 1); c.drawImage(cg, bx + pad + pbw + 16, by + 18, cw, ch);
  c.textBaseline = "alphabetic";
  const blob: Blob = await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no()), "image/png"));
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `heygecko-${t.id}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
