"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Clock, CornerDownLeft } from "lucide-react";
import { fetchSearch, type SearchResult } from "@/lib/marketApi";

interface Recent { ticker: string; name: string }

function getRecent(): Recent[] {
  try { return JSON.parse(localStorage.getItem("stocksage-recent") || "[]"); } catch { return []; }
}
function pushRecent(r: Recent) {
  try {
    const list = [r, ...getRecent().filter((x) => x.ticker !== r.ticker)].slice(0, 5);
    localStorage.setItem("stocksage-recent", JSON.stringify(list));
  } catch { /* ignore */ }
}

export default function CommandSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
      if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-search", onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("open-search", onOpen); };
  }, []);

  useEffect(() => {
    if (open) { setRecent(getRecent()); setQ(""); setResults([]); setActive(0); setTimeout(() => inputRef.current?.focus(), 50); }
  }, [open]);

  useEffect(() => {
    if (q.trim().length < 1) { setResults([]); return; }
    const t = setTimeout(() => fetchSearch(q).then((r) => { setResults(r); setActive(0); }).catch(() => {}), 130);
    return () => clearTimeout(t);
  }, [q]);

  const items = q.trim() ? results : [];
  const go = (r: { ticker: string; name: string }) => {
    pushRecent(r); setOpen(false);
    router.push(`/research/${r.ticker}?name=${encodeURIComponent(r.name)}`);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const list = q.trim() ? results : recent;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % Math.max(1, list.length)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + list.length) % Math.max(1, list.length)); }
    else if (e.key === "Enter") {
      const pick = list[active];
      if (pick) go(pick);
      else if (q.trim()) go({ ticker: q.trim().toUpperCase().replace(/\s+/g, ""), name: q.trim() });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="cmd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[150] flex items-start justify-center pt-[14vh] px-4"
          style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
          onClick={() => setOpen(false)}>
          <motion.div initial={{ scale: 0.96, y: -10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl glass-strong rounded-2xl overflow-hidden border border-primary/30 shadow-glow-lg">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
              <Search className="w-4 h-4 text-primary" />
              <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
                placeholder="Search any stock — Reliance, INFY, HDFC Bank…"
                className="flex-1 bg-transparent outline-none text-ink placeholder:text-dim/70 text-sm" />
              <kbd className="text-[9px] font-mono text-dim border border-border rounded px-1.5 py-0.5">ESC</kbd>
            </div>
            <div className="max-h-[50vh] overflow-y-auto py-1">
              {!q.trim() && recent.length > 0 && (
                <div className="px-3 py-1 text-[9px] uppercase tracking-widest text-dim flex items-center gap-1.5"><Clock className="w-3 h-3" /> Recent</div>
              )}
              {(q.trim() ? items : recent).map((r, i) => (
                <button key={r.ticker} onMouseEnter={() => setActive(i)} onClick={() => go(r)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${i === active ? "bg-primary/10" : "hover:bg-primary/5"}`}>
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="font-mono font-bold text-sm text-primary w-24 shrink-0">{r.ticker}</span>
                    <span className="text-sm text-ink truncate">{r.name}</span>
                  </span>
                  {("sector" in r && (r as SearchResult).sector) ? <span className="text-[10px] font-mono text-dim shrink-0">{(r as SearchResult).sector}</span> : null}
                </button>
              ))}
              {q.trim() && items.length === 0 && (
                <div className="px-4 py-4 text-sm text-dim font-mono">Try a ticker symbol like TATAMOTORS or INFY</div>
              )}
            </div>
            <div className="px-4 py-2 border-t border-border flex items-center gap-3 text-[10px] font-mono text-dim">
              <span className="inline-flex items-center gap-1"><CornerDownLeft className="w-3 h-3" /> select</span>
              <span>↑↓ navigate</span>
              <span className="ml-auto">⌘K to toggle</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
