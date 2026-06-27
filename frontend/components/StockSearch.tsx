"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ScanLine, ArrowRight } from "lucide-react";
import { fetchSearch, type SearchResult } from "@/lib/marketApi";

export default function StockSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Debounced autocomplete query.
  useEffect(() => {
    const q = value.trim();
    if (!q) { setResults([]); setOpen(false); return; }
    const t = setTimeout(() => {
      fetchSearch(q)
        .then((r) => { setResults(r); setOpen(true); setActive(0); })
        .catch(() => setResults([]));
    }, 140);
    return () => clearTimeout(t);
  }, [value]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const goTo = (r?: SearchResult) => {
    const pick = r || results[active];
    if (pick) {
      router.push(`/research/${pick.ticker}?name=${encodeURIComponent(pick.name)}`);
      return;
    }
    const t = value.trim().toUpperCase().replace(/\s+/g, "").replace(/\.(NS|BO)$/i, "");
    if (t) router.push(`/research/${t}`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (!open || !results.length) {
      if (e.key === "Enter") goTo();
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % results.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + results.length) % results.length); }
    else if (e.key === "Enter") { e.preventDefault(); goTo(); }
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <div
        className={`glass flex items-center gap-3 rounded-2xl px-5 py-4 transition-all duration-300 ${
          focused ? "shadow-glow border-primary/60" : "border-primary/20"
        }`}
      >
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          onFocus={() => { setFocused(true); if (results.length) setOpen(true); }}
          onBlur={() => setFocused(false)}
          placeholder="Search any NSE stock — name or ticker (Reliance, INFY, HDFC Bank)"
          className="flex-1 bg-transparent outline-none text-ink placeholder:text-dim/70 font-body text-base sm:text-lg"
        />
        <ScanLine className={`w-5 h-5 ${focused ? "text-primary animate-slow-pulse" : "text-dim"}`} />
        <button
          onClick={() => goTo()}
          aria-label="Research"
          className="grid place-items-center w-10 h-10 rounded-xl bg-primary/15 hover:bg-primary/30 border border-primary/40 transition-colors"
        >
          <ArrowRight className="w-5 h-5 text-primary" />
        </button>
      </div>

      {open && (
        <div className="absolute z-30 mt-2 w-full glass-strong rounded-xl overflow-hidden border border-border max-h-80 overflow-y-auto">
          {results.length === 0 ? (
            <div className="px-4 py-3 text-sm text-dim font-mono">
              No match — try typing an NSE ticker symbol directly, then Enter.
            </div>
          ) : (
            results.map((r, i) => (
              <button
                key={r.ticker}
                onMouseEnter={() => setActive(i)}
                onClick={() => goTo(r)}
                className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                  i === active ? "bg-primary/10" : "hover:bg-primary/5"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="font-mono font-bold text-sm text-primary w-24 shrink-0">{r.ticker}</span>
                  <span className="text-sm text-ink truncate">{r.name}</span>
                </span>
                <span className="text-[10px] font-mono text-dim shrink-0">{r.sector}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
