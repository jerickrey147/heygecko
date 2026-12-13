import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PoweredBanner } from "@/components/Brand";
import Faq from "@/components/Faq";
import { CHARACTERS } from "@/lib/card3d/types";
import { AvatarGroup, CardStack, ImageTrail, Sticker, TextReveal } from "@/components/fx/Fx";

const CARDS = [
  { href: "/roast", img: "roast", alt: "Roast My Wallet", cta: "Get Roasted" },
  { href: "/update", img: "update", alt: "Today’s Update", cta: "Watch Update" },
  { href: "/recap", img: "recap", alt: "Wallet Recap", cta: "View Recap" },
  { href: "/analysis", img: "analysis", alt: "Gecko Analysis", cta: "Explore Analysis" },
];
const MOODS = Object.values(CHARACTERS).map((c) => ({ img: c.img, label: c.name, sub: c.role, accent: c.accent }));

export default function Home() {
  return (
    <>
      <ImageTrail />
      <Sticker />
      <section className="hero-t">
        <TextReveal text="Your Solana gecko analyst" />
        <p className="shim">Roasts, recaps and daily updates, straight from CoinGecko data.</p>
      </section>
      <section className="hero">
        {CARDS.map((c) => (
          <Link key={c.href} href={c.href} className="tile" aria-label={c.alt}>
            <img src={`/cards/${c.img}.webp`} alt={c.alt} />
            <span className="tag">{c.cta}<ArrowRight size={16} /></span>
          </Link>
        ))}
      </section>
      <PoweredBanner />
      <p className="script shim tagline">Let’s explore the Solana ecosystem together!</p>
      <section className="stack-sec">
        <h2>Which gecko trader are you?</h2>
        <p>Five trader personalities, one for every wallet. <span className="hint-hover">Hover the deck to fan it out.</span><span className="hint-tap">Tap the card to meet the next one.</span></p>
        <CardStack cards={MOODS} />
      </section>
      <div className="foot-fx" style={{ justifyContent: "center" }}><div style={{ display: "flex", alignItems: "center", gap: 14 }}><AvatarGroup /><span className="muted">Join the gecko gang</span></div></div>
      <Faq />
    </>
  );
}
