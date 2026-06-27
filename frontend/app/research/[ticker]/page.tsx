"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, AlertOctagon } from "lucide-react";
import { useResearchStream } from "@/lib/sse";
import { AGENT_DEFS } from "@/lib/agents";
import { rupee, compactRupee, compactNum, num } from "@/lib/format";
import { API_BASE } from "@/lib/api";
import AgentCard from "@/components/AgentCard";
import ResearchFeed from "@/components/ResearchFeed";
import VerdictReport from "@/components/VerdictReport";

export default function ResearchPage() {
  const params = useParams();
  const ticker = String(params.ticker || "").toUpperCase();

  // Friendly company name from ?name= (read once, client-side; not rendered on
  // server, so no hydration mismatch).
  const [companyName] = useState<string | undefined>(() => {
    if (typeof window === "undefined") return undefined;
    return new URLSearchParams(window.location.search).get("name") || undefined;
  });

  // Only render the friendly name after mount so SSR (ticker) and first client
  // render agree — the name itself still feeds the hook synchronously above.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const stream = useResearchStream(ticker, companyName);
  const displayName = mounted ? stream.result?.company_name || companyName || ticker : ticker;
  const price = stream.result?.price_data;
  const change = (price?.change_percent as number) ?? 0;

  // Live price polling (every 10s) with a green/red tick flash on change.
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [flash, setFlash] = useState<"up" | "down" | "">("");
  const livePriceRef = useRef<number | null>(null);
  useEffect(() => {
    if (price?.current_price && livePriceRef.current == null) {
      livePriceRef.current = price.current_price as number;
      setLivePrice(price.current_price as number);
    }
  }, [price?.current_price]);
  useEffect(() => {
    if (!ticker) return;
    const poll = async () => {
      try {
        const r = await fetch(`${API_BASE}/stock/chart/${ticker}?period=5d`);
        if (!r.ok) return;
        const d = await r.json();
        const last = d.points?.[d.points.length - 1]?.close;
        if (typeof last === "number" && last !== livePriceRef.current) {
          const dir = livePriceRef.current != null && last > livePriceRef.current ? "up" : "down";
          livePriceRef.current = last;
          setLivePrice(last);
          setFlash(dir);
          setTimeout(() => setFlash(""), 600);
        }
      } catch { /* ignore */ }
    };
    const id = setInterval(poll, 10000);
    return () => clearInterval(id);
  }, [ticker]);

  const shownPrice = livePrice ?? (price?.current_price as number | undefined);

  return (
    <main className="min-h-screen px-4 sm:px-6 py-5 max-w-7xl mx-auto">
      {/* HUD header bar */}
      <div className="relative flex items-center justify-between gap-3 mb-5 pb-3 flex-wrap"
        style={{ borderBottom: "1px solid var(--border-dim)" }}>
        <div className="absolute left-0 right-0 bottom-0 h-px"
          style={{ background: "linear-gradient(90deg, transparent, var(--cyan), transparent)", opacity: 0.5 }} />
        <Link href="/" className="flex items-center gap-2 text-dim hover:text-primary transition-colors text-sm">
          <ArrowLeft className="w-4 h-4" /> <span className="font-display">STOCKSAGE</span>
        </Link>

        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-mono font-bold text-lg text-ink tracking-wide">{ticker}</span>
          <span className="text-xs text-dim truncate max-w-[180px]">{displayName}</span>
          {shownPrice ? (
            <span className={`font-mono text-base text-ink rounded px-1 ${flash === "up" ? "flash-up" : flash === "down" ? "flash-down" : ""}`}>
              {rupee(shownPrice)}
            </span>
          ) : (
            <span className="font-mono text-xs text-dim animate-slow-pulse">fetching tape…</span>
          )}
          {price?.current_price ? (
            <span className={`font-mono text-xs ${change >= 0 ? "price-up" : "price-down"}`}>
              {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(2)}%
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-4 text-[11px] font-mono text-dim">
          {price?.volume ? <span className="inline-flex items-center gap-1"><span className="live-dot" /> Vol {compactNum(price.volume)}</span> : null}
          {price?.market_cap ? <span>MCap {compactRupee(price.market_cap)}</span> : null}
          {price?.pe_ratio ? <span>P/E {num(price.pe_ratio, 1)}</span> : null}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1 w-full bg-border rounded-full overflow-hidden mb-6">
        <motion.div
          className="h-full bg-gradient-to-r from-primary to-secondary"
          animate={{ width: `${Math.round(stream.progress * 100)}%` }}
          transition={{ duration: 0.4 }}
        />
      </div>

      <div className="grid lg:grid-cols-5 gap-5">
        {/* LEFT — Agent mission control (40%) */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono uppercase tracking-widest text-dim mb-1">
            <span>Agent mission control</span>
            <span className="text-primary">
              {Object.values(stream.agents).filter((a) => a.phase === "complete" || a.phase === "error").length}/6
            </span>
          </div>
          {AGENT_DEFS.map((def, i) => (
            <AgentCard key={def.key} agent={stream.agents[def.key]} index={i} />
          ))}
        </div>

        {/* RIGHT — Live output → Verdict (60%) */}
        <div className="lg:col-span-3">
          {stream.error && !stream.isComplete && (
            <div className="glass-strong rounded-xl p-5 border border-bear/40 flex items-start gap-3 mb-4">
              <AlertOctagon className="w-5 h-5 text-bear shrink-0 mt-0.5" />
              <div>
                <div className="font-display text-bear text-sm">Research interrupted</div>
                <p className="text-xs text-dim mt-1 font-mono">{stream.error}</p>
                <Link href="/" className="text-xs text-primary mt-2 inline-block hover:underline">
                  ← Try another stock
                </Link>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait">
            {stream.isComplete && stream.result ? (
              <motion.div key="verdict" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <VerdictReport result={stream.result} />
              </motion.div>
            ) : (
              <motion.div key="feed" exit={{ opacity: 0, y: -10 }}>
                <div className="glass-strong rounded-xl p-5 mb-4 relative overflow-hidden">
                  <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-primary/10 to-transparent animate-scan pointer-events-none" />
                  <div className="font-display text-sm tracking-[0.3em] text-primary uppercase">
                    Initiating research sequence
                  </div>
                  <p className="text-xs text-dim mt-1 font-mono">
                    6 agents are researching {displayName} in parallel — watch them work.
                  </p>
                </div>
                <div className="glass-strong rounded-xl p-5 min-h-[300px]">
                  <ResearchFeed feed={stream.feed} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
