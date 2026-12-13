import type { Trader } from "./traderType";

export type CharId = "scope" | "bedrock" | "yolo" | "patch" | "pip";
export interface CardData {
  address: string; period: string;
  totalValue: number; change24h: number; change24hPct: number;
  realized: number; unrealized: number; tradedTokens: number;
  holdings: { symbol: string; value: number; share: number; change: number; liquidity: string; safety: string }[];
  best: [string, number][]; worst: [string, number][];
  risks: { level: string; title: string; text: string }[];
  trader: Trader;
}
/** The 5 Wallet Recap characters. Each trader type (see traderType.ts) is played by one of them. */
export const CHARACTERS: Record<CharId, { name: string; role: string; accent: string; img: string; thumb: string }> = {
  scope: { name: "Scope", role: "The Sharpshooter", accent: "#ff3b5c", img: "/cards/char-scope.webp", thumb: "/cards/char-scope-thumb.webp" },
  bedrock: { name: "Bedrock", role: "The Diamond Holder", accent: "#ffc933", img: "/cards/char-bedrock.webp", thumb: "/cards/char-bedrock-thumb.webp" },
  yolo: { name: "Yolo", role: "The Degen", accent: "#ff4fa3", img: "/cards/char-yolo.webp", thumb: "/cards/char-yolo-thumb.webp" },
  patch: { name: "Patch", role: "The Survivor", accent: "#ff8a3d", img: "/cards/char-patch.webp", thumb: "/cards/char-patch-thumb.webp" },
  pip: { name: "Pip", role: "The Wanderer", accent: "#5aa9ff", img: "/cards/char-pip.webp", thumb: "/cards/char-pip-thumb.webp" },
};
export const FINISHES = ["Holographic foil", "Liquid chrome", "Gold leaf", "ASCII gradient", "1-bit dither", "Particle glow", "Sand grain", "Duotone dither", "LED screen", "ASCII cutouts", "Greyscale dither", "Dot matrix", "Starlight stipple"];
export const BACKGROUNDS = ["chrome", "gecko", "aurora", "deep", "none"] as const;
