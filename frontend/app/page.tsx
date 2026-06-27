"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { fetchScanStatus, fetchSignals, type MarketSignals } from "@/lib/marketApi";
import StockSearch from "@/components/StockSearch";
import MarketDashboard from "@/components/MarketDashboard";

const FEATURES = ["⚡ 7 Parallel Agents", "📡 Live Streaming", "🧠 Deep Research"];

export default function Home() {
  const router = useRouter();
  const [signals, setSignals] = useState<MarketSignals | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPoll = () => { if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; } };

  const load = async (refresh = false) => {
    try {
      const data = await fetchSignals(refresh);
      if (data.rockets?.length || data.falling?.length) {
        setSignals(data); setScanning(false); setProgress(100); stopPoll();
        return;
      }
      // scan kicked off → poll status until it finishes, then refetch result
      setScanning(true);
      setProgress(data.progress || 1);
      if (!pollRef.current) {
        pollRef.current = setInterval(async () => {
          try {
            const st = await fetchScanStatus();
            setProgress(st.progress || 0);
            if (!st.running && st.progress >= 100) {
              stopPoll();
              const result = await fetchSignals(false);
              setSignals(result); setScanning(false);
            }
          } catch { /* ignore */ }
        }, 1500);
      }
    } catch {
      setScanning(false);
    }
  };

  useEffect(() => {
    load(false);
    return stopPoll;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const movers = [...(signals?.rockets || []).slice(0, 3), ...(signals?.falling || []).slice(0, 2)];

  return (
    <main className="min-h-screen pt-6 pb-10">
      {/* ---- HERO ---- */}
      <div className="max-w-2xl mx-auto px-6 text-center mb-10">
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="font-display font-bold tracking-tight text-6xl sm:text-7xl"
        >
          <span className="text-gradient data-glitch">STOCKSAGE</span>
        </motion.h1>
        <div className="mx-auto mt-3 h-[2px] w-40 bg-gradient-to-r from-transparent via-primary to-transparent" />
        <p className="mt-5 text-dim text-base sm:text-lg">8 AI agents. Every NSE/BSE stock. Real-time analysis.</p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="mt-8"
        >
          <StockSearch />
        </motion.div>

        {/* dynamic top-movers chips */}
        <div className="mt-5 flex flex-wrap justify-center gap-2 min-h-[34px]">
          {movers.length > 0
            ? movers.map((m) => {
                const up = m.change_percent >= 0;
                return (
                  <button
                    key={m.ticker}
                    onClick={() => router.push(`/research/${m.ticker}?name=${encodeURIComponent(m.name)}`)}
                    className="font-mono text-xs px-3 py-1.5 rounded-full border border-border bg-surface/60 hover:border-primary/50 transition-colors"
                  >
                    {m.ticker} <span className={up ? "price-up" : "price-down"}>{up ? "+" : ""}{m.change_percent.toFixed(1)}%</span>
                  </button>
                );
              })
            : ["RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK"].map((t) => (
                <button key={t} onClick={() => router.push(`/research/${t}`)}
                  className="font-mono text-xs px-3 py-1.5 rounded-full border border-border bg-surface/60 text-dim hover:border-primary/50 transition-colors">
                  {t}
                </button>
              ))}
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {FEATURES.map((f) => (
            <div key={f} className="glass rounded-full px-4 py-2 text-sm text-dim">{f}</div>
          ))}
        </div>
      </div>

      {/* ---- MARKET DASHBOARD ---- */}
      <MarketDashboard signals={signals} scanning={scanning} progress={progress} onRefresh={() => load(true)} />

      <p className="text-center text-xs text-dim/60 max-w-md mx-auto px-6 mt-6">
        Research synthesis, not financial advice. StockSage summarizes public data — always do your own diligence.
      </p>
    </main>
  );
}
