"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

const LINKS = [
  { href: "/", label: "HOME" },
  { href: "/screen", label: "SCREENER" },
  { href: "/compare", label: "COMPARE" },
  { href: "/portfolio", label: "PORTFOLIO" },
  { href: "/funds", label: "FUNDS" },
  { href: "/fno", label: "F&O" },
  { href: "/briefing", label: "BRIEFING" },
];

export default function Navbar() {
  const pathname = usePathname();
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const openSearch = () => window.dispatchEvent(new Event("open-search"));

  return (
    <nav
      className="fixed top-0 inset-x-0 z-40 h-[52px] flex items-center gap-4 px-4 sm:px-6"
      style={{
        background: "color-mix(in srgb, var(--bg-base) 85%, transparent)",
        backdropFilter: "blur(20px)",
        borderBottom: "1px solid var(--border-dim)",
      }}
    >
      <Link href="/" className="flex items-center gap-2 shrink-0">
        <span className="font-display font-bold text-sm tracking-[0.15em] text-gradient">STOCKSAGE</span>
        <span className="hidden md:inline text-[9px] text-dim uppercase tracking-widest">AI Research Platform</span>
      </Link>

      <div className="hidden lg:flex items-center gap-5 ml-2 flex-1">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="group relative text-[11px] font-display tracking-[0.12em] transition-colors"
            style={{ color: active(l.href) ? "var(--cyan)" : "var(--text-secondary)" }}>
            {l.label}
            <span className="absolute -bottom-1 left-0 h-px w-full origin-left bg-[var(--cyan)] transition-transform duration-300"
              style={{ transform: active(l.href) ? "scaleX(1)" : "scaleX(0)" }} />
            <span className="absolute -bottom-1 left-0 h-px w-full origin-left bg-[var(--cyan)] scale-x-0 group-hover:scale-x-100 transition-transform duration-300" />
          </Link>
        ))}
      </div>

      <div className="flex items-center gap-3 ml-auto">
        <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono text-bull">
          <span className="live-dot" style={{ background: "var(--bull)", boxShadow: "0 0 6px var(--bull)" }} /> NSE LIVE
        </span>
        <button onClick={openSearch} aria-label="Search (Cmd+K)"
          className="inline-flex items-center gap-1.5 text-[10px] font-mono text-dim px-2.5 py-1.5 rounded-lg glass border border-border hover:border-primary/50 hover:text-primary transition-colors">
          <Search className="w-3.5 h-3.5" /> <span className="hidden sm:inline">⌘K</span>
        </button>
        <ThemeToggle />
      </div>
    </nav>
  );
}
