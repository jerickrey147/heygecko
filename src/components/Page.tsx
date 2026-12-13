import { Flame, Search, TrendingUp, Tv } from "lucide-react";
import { PoweredChip } from "./Brand";
import { TextReveal } from "./fx/Fx";
const ICONS: Record<string, React.ReactNode> = { Roast: <Flame />, Update: <Tv />, Recap: <TrendingUp />, Analysis: <Search /> };
export default function Page({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  const clean = title.replace(/^[^\p{L}\p{N}]+/u, "");
  const key = Object.keys(ICONS).find((k) => clean.includes(k));
  return (
    <div className="page">
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>{key && <span className="ic" style={{ color: "var(--lime)", display: "grid" }}>{ICONS[key]}</span>}<TextReveal text={clean} /></div>
      <p className="sub">{sub}</p>
      <PoweredChip />
      {children}
    </div>
  );
}
