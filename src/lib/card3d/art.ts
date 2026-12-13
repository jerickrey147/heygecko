import { CHARACTERS, type CardData, type CharId } from "./types";
import { fmt$, short } from "./fmt";

export const FW = 1600, FH = 1000;
const CARD = { W: 3.2, H: 2 };
export const WIN = { x: 0.78, y: 0, w: 1.3, h: 1.5, r: 0.07 };
const mk = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const px = { cx: (WIN.x / CARD.W + 0.5) * FW, cy: (0.5 - WIN.y / CARD.H) * FH, w: (WIN.w / CARD.W) * FW, h: (WIN.h / CARD.H) * FH };
const SANS = '"Inter Variable","Inter","Helvetica Neue",Arial,sans-serif', MONO = '"JetBrains Mono Variable","JetBrains Mono",ui-monospace,Menlo,monospace', DISP = '"Fredoka Variable",' + SANS;

/** Brand images painted onto the card (CoinGecko mark on the back, HeyGecko icon on the front) must be decoded before drawing. */
let cgImg: HTMLImageElement | null = null, hgImg: HTMLImageElement | null = null, artLoad: Promise<void> | null = null;
const HG_BOX = { x: 43, y: 47, w: 230, h: 246 }; // the icon's visible area inside logo-icon.png (320x320, transparent padding)
const img = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
export function loadArt(): Promise<void> {
  return (artLoad ??= Promise.all([img("/brand/cg-symbol.svg"), img("/brand/logo-icon.png")]).then(([a, b]) => { cgImg = a; hgImg = b; }));
}

/** Contour-line backdrop that the finish shaders then restyle. */
export function drawArt(light: boolean) {
  const c = mk(FW, FH), x = c.getContext("2d")!;
  x.fillStyle = light ? "#eef3e6" : "#07100c"; x.fillRect(0, 0, FW, FH);
  const g = x.createRadialGradient(px.cx, px.cy, 10, px.cx, px.cy, 900);
  g.addColorStop(0, light ? "rgba(140,195,81,.5)" : "rgba(163,255,60,.26)"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, FW, FH); x.lineWidth = 2.2;
  for (let i = 0; i < 40; i++) {
    const t = i / 39, e = 14 + i * 22;
    x.globalAlpha = (1 - t * 0.55) * (light ? 0.6 : 0.85);
    x.strokeStyle = `hsl(${95 + t * 175} 90% ${light ? 36 : 58}%)`;
    x.beginPath(); x.roundRect(px.cx - px.w / 2 - e, px.cy - px.h / 2 - e, px.w + 2 * e, px.h + 2 * e, 40 + e * 0.8); x.stroke();
  }
  return c;
}

export function drawFront(d: CardData, mood: CharId, light: boolean) {
  const c = mk(FW, FH), x = c.getContext("2d")!, fg = light ? "#0c1a10" : "#f3f8ee", mu = light ? "#4a5d4f" : "#8fa396";
  const pnl = d.realized + d.unrealized;
  const sc = x.createLinearGradient(0, 0, 960, 0); sc.addColorStop(0, light ? "rgba(250,253,246,.82)" : "rgba(4,9,6,.82)"); sc.addColorStop(0.75, light ? "rgba(250,253,246,.6)" : "rgba(4,9,6,.6)"); sc.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = sc; x.fillRect(0, 0, 960, FH);
  x.shadowColor = light ? "rgba(255,255,255,.8)" : "rgba(0,0,0,.8)"; x.shadowBlur = 14;
  // HeyGecko icon (HD brand asset) + wordmark; falls back to a drawn foot if the image failed to load
  if (hgImg) x.drawImage(hgImg, HG_BOX.x, HG_BOX.y, HG_BOX.w, HG_BOX.h, 60, 52, 82, 88);
  else { x.fillStyle = "#a3ff3c"; x.beginPath(); x.arc(100, 108, 17, 0, 7); x.fill();
    ([[70, 80], [100, 66], [130, 80]] as const).forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 10, 0, 7); x.fill(); x.lineWidth = 7; x.strokeStyle = "#a3ff3c"; x.beginPath(); x.moveTo(100, 108); x.lineTo(a, b); x.stroke(); }); }
  x.font = `700 66px ${DISP}`; x.fillStyle = fg; x.fillText("Hey", 160, 112); const hw = x.measureText("Hey").width; x.fillStyle = "#a3ff3c"; x.fillText("Gecko", 160 + hw + 4, 112);
  const tg = x.createLinearGradient(160, 0, 440, 0); tg.addColorStop(0, "#14f195"); tg.addColorStop(1, "#9945ff");
  x.fillStyle = tg; x.font = `500 22px ${MONO}`; x.fillText("SOLANA  ·  WALLET RECAP", 162, 150);
  const label = (t: string, y: number) => { x.fillStyle = mu; x.font = `500 27px ${MONO}`; x.letterSpacing = "3px"; x.fillText(t, 70, y); x.letterSpacing = "0px"; };
  label("TOTAL P&L", 520); x.fillStyle = pnl < 0 ? "#ff6b6b" : fg; x.font = `700 100px ${SANS}`; x.fillText(fmt$(pnl, true), 70, 610);
  label("REALIZED  /  UNREALIZED", 668);
  x.font = `600 38px ${SANS}`; x.fillStyle = d.realized < 0 ? "#ff6b6b" : "#a3ff3c"; const a = fmt$(d.realized, true); x.fillText(a, 70, 716);
  x.fillStyle = mu; x.fillText("/", 70 + x.measureText(a).width + 18, 716);
  x.fillStyle = d.unrealized < 0 ? "#ff6b6b" : "#a3ff3c"; x.fillText(fmt$(d.unrealized, true), 70 + x.measureText(a).width + 52, 716);
  label("TRADER TYPE", 790);
  x.fillStyle = CHARACTERS[mood].accent; x.beginPath(); for (let i = 0; i < 5; i++) { const an = -1.5708 + i * 1.2566; x.lineTo(92 + 18 * Math.cos(an), 836 + 18 * Math.sin(an)); } x.fill();
  x.fillStyle = fg; x.font = `700 46px ${SANS}`; x.fillText(d.trader.name.toUpperCase(), 124, 850);
  { let z = 24; do { x.font = `500 ${z}px ${SANS}`; z -= 1; } while (x.measureText(d.trader.reason).width > 800 && z > 14); x.fillStyle = mu; x.fillText(d.trader.reason, 124, 888); }
  x.fillStyle = "#14f195"; x.beginPath(); x.arc(88, 930, 20, 0, 7); x.fill(); x.fillStyle = "#9945ff"; x.beginPath(); x.arc(88, 930, 20, 1, 4.1); x.fill();
  x.fillStyle = mu; x.font = `500 28px ${MONO}`; x.fillText(short(d.address), 124, 940);
  return c;
}

export function drawBack(d: CardData, light: boolean) {
  const c = mk(FW, FH), x = c.getContext("2d")!, fg = light ? "#0c1a10" : "#f3f8ee", mu = light ? "#4a5d4f" : "#a5b8aa";
  const ln = light ? "rgba(0,0,0,.14)" : "rgba(255,255,255,.14)", tl = light ? "rgba(0,0,0,.05)" : "rgba(255,255,255,.06)";
  const col = (n: number) => (n < 0 ? "#ff6b6b" : "#a3ff3c");
  x.fillStyle = light ? "rgba(250,253,246,.97)" : "rgba(5,11,8,.96)"; x.beginPath(); x.roundRect(50, 50, 1500, 900, 32); x.fill();
  const lab = (t: string, X: number, Y: number) => { x.fillStyle = mu; x.font = `500 20px ${MONO}`; x.letterSpacing = "3px"; x.fillText(t, X, Y); x.letterSpacing = "0px"; };
  const fit = (t: string, maxW: number, size: number, wt: number, f: string) => { let z = size; do { x.font = `${wt} ${z}px ${f}`; z -= 2; } while (x.measureText(t).width > maxW && z > 14); };
  const hr = (Y: number) => { x.fillStyle = ln; x.fillRect(90, Y, 1420, 2); };
  x.fillStyle = fg; x.font = `700 50px ${DISP}`; x.fillText("Wallet Recap", 90, 135);
  x.textAlign = "right"; x.fillStyle = mu; x.font = `500 24px ${MONO}`; x.fillText(short(d.address), 1510, 112); x.fillText(d.period, 1510, 148); x.textAlign = "left";
  // "CoinGecko Analyst Certified" seal, centred in the header between the title and the address
  { const X = 470, Y = 64, W = 650, H = 88, R = 44, cy = Y + H / 2;
    x.fillStyle = light ? "rgba(140,195,81,.16)" : "rgba(255,232,102,.07)"; x.beginPath(); x.roundRect(X, Y, W, H, R); x.fill();
    const sg = x.createLinearGradient(X, 0, X + W, 0); sg.addColorStop(0, "#FFE866"); sg.addColorStop(1, "#8CC351");
    x.strokeStyle = sg; x.lineWidth = 3; x.beginPath(); x.roundRect(X, Y, W, H, R); x.stroke();
    if (cgImg) x.drawImage(cgImg, X + 14, cy - 33, 66, 66); else { x.fillStyle = "#FFE866"; x.beginPath(); x.arc(X + 47, cy, 33, 0, 7); x.fill(); }
    x.fillStyle = light ? "#2f5d0a" : "#FFE866"; x.letterSpacing = "1px"; fit("COINGECKO ANALYST CERTIFIED", 470, 30, 700, DISP); x.fillText("COINGECKO ANALYST CERTIFIED", X + 96, cy - 3); x.letterSpacing = "0px";
    x.fillStyle = mu; fit("Every figure verified with CoinGecko data", 470, 19, 500, MONO); x.fillText("Every figure verified with CoinGecko data", X + 96, cy + 27);
    x.fillStyle = "#8CC351"; x.beginPath(); x.arc(X + W - 46, cy, 25, 0, 7); x.fill();
    x.strokeStyle = "#06210f"; x.lineWidth = 6; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(X + W - 57, cy + 1); x.lineTo(X + W - 49, cy + 10); x.lineTo(X + W - 34, cy - 8); x.stroke(); x.lineCap = "butt"; x.lineJoin = "miter"; }
  hr(172);
  ([["TOTAL VALUE", fmt$(d.totalValue), fg, "on Solana"], ["24H CHANGE", fmt$(d.change24h), col(d.change24h), d.change24hPct.toFixed(1) + "%"], ["REALIZED PNL", fmt$(d.realized, true), col(d.realized), "all time"], ["UNREALIZED PNL", fmt$(d.unrealized, true), col(d.unrealized), "current holdings"]] as const).forEach(([l, v, cl, sub], i) => {
    const X = 90 + i * 360, Y = 200; x.fillStyle = tl; x.beginPath(); x.roundRect(X, Y, 340, 140, 18); x.fill();
    lab(l, X + 24, Y + 40); x.fillStyle = cl; fit(v, 292, 40, 700, SANS); x.fillText(v, X + 24, Y + 90); x.fillStyle = mu; x.font = `500 22px ${MONO}`; x.fillText(sub, X + 24, Y + 122);
  });
  lab("HOLDINGS", 90, 392);
  const cx = [90, 330, 540, 740, 960, 1260], hd = ["TOKEN", "VALUE", "SHARE", "24H", "POOL LIQUIDITY", "LIQUIDITY CHECK"];
  x.fillStyle = mu; x.font = `500 18px ${MONO}`; hd.forEach((h, i) => x.fillText(h, cx[i], 428)); hr(442);
  d.holdings.slice(0, 2).forEach((h, i) => { const Y = 482 + i * 40; x.fillStyle = fg; x.font = `700 28px ${SANS}`; x.fillText(h.symbol, cx[0], Y);
    x.font = `500 26px ${SANS}`; [fmt$(h.value), h.share.toFixed(0) + "%"].forEach((t, k) => x.fillText(t, cx[k + 1], Y));
    x.fillStyle = col(h.change); x.fillText(h.change.toFixed(1) + "%", cx[3], Y); x.fillStyle = fg; x.fillText(h.liquidity, cx[4], Y); x.fillText(h.safety, cx[5], Y); });
  const list = (t: string, rows: [string, number][], X: number) => { lab(t, X, 566); rows.slice(0, 3).forEach(([n, v], i) => { const Y = 614 + i * 48; x.fillStyle = ln; x.fillRect(X, Y + 14, 660, 1);
    x.fillStyle = fg; fit(n, 400, 28, 600, SANS); x.fillText(n, X, Y); x.fillStyle = col(v); x.font = `700 28px ${SANS}`; x.textAlign = "right"; x.fillText(fmt$(v, true), X + 660, Y); x.textAlign = "left"; }); };
  list("BEST TRADES", d.best, 90); list("WORST TRADES", d.worst, 850);
  const r = d.risks[0]; if (r) { x.fillStyle = tl; x.beginPath(); x.roundRect(90, 768, 1420, 104, 16); x.fill(); x.fillStyle = "#ff6b6b"; x.fillRect(90, 768, 8, 104);
    x.fillStyle = fg; fit(`${r.level} · ${r.title}`, 1340, 30, 700, SANS); x.fillText(`${r.level} · ${r.title}`, 122, 810);
    x.fillStyle = mu; fit(r.text, 1340, 24, 400, SANS); x.fillText(r.text, 122, 848); }
  x.fillStyle = mu; x.font = `500 20px ${MONO}`; x.fillText(`${d.tradedTokens} traded tokens  ·  Data provided by CoinGecko API  ·  Not financial advice`, 90, 916);
  return c;
}

export function glyphAtlas() {
  const c = mk(640, 64), x = c.getContext("2d")!; x.fillStyle = "#000"; x.fillRect(0, 0, 640, 64);
  x.fillStyle = "#fff"; x.font = `700 54px ${MONO}`; x.textAlign = "center"; x.textBaseline = "middle";
  [..." .:-=+*#%@"].forEach((ch, i) => x.fillText(ch, i * 64 + 32, 36)); return c;
}
export function labelTex(t: string) {
  const c = mk(512, 64), x = c.getContext("2d")!; x.fillStyle = "#e8e2d0"; x.font = `500 30px ${MONO}`; x.textAlign = "center"; x.textBaseline = "middle"; x.letterSpacing = "4px"; x.fillText(t, 256, 34); return c;
}
