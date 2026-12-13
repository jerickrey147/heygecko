"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, House, Search, TrendingUp, Tv } from "lucide-react";

/** Mobile-only bottom tab bar (X / Facebook style). Hidden on desktop via CSS. */
const TABS = [
  { href: "/", label: "Home", Icon: House },
  { href: "/roast", label: "Roast", Icon: Flame },
  { href: "/update", label: "Update", Icon: Tv },
  { href: "/recap", label: "Recap", Icon: TrendingUp },
  { href: "/analysis", label: "Analysis", Icon: Search },
];

export default function BottomNav() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Primary">
      {TABS.map(({ href, label, Icon }) => {
        const on = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={on ? "on" : ""}
            aria-label={label}
            aria-current={on ? "page" : undefined}
            // Tapping the tab you're already on scrolls to top, like X.
            onClick={() => { if (on) scrollTo({ top: 0, behavior: "smooth" }); }}
          >
            <Icon size={25} strokeWidth={on ? 2.8 : 1.9} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
