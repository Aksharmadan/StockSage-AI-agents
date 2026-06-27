"use client";

import { motion } from "framer-motion";
import { RefreshCw, Rocket, TrendingDown, Radar } from "lucide-react";
import type { MarketSignals } from "@/lib/marketApi";
import SignalCard from "./SignalCard";

function ago(ts: number | null | undefined): string {
  if (!ts) return "never";
  const mins = Math.floor((Date.now() / 1000 - ts) / 60);
  if (mins < 1) return "just now";
  if (mins === 1) return "1 minute ago";
  if (mins < 60) return `${mins} minutes ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

function Column({
  title, subtitle, icon, accent, children,
}: { title: string; subtitle: string; icon: React.ReactNode; accent: string; children: React.ReactNode }) {
  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2 mb-3">
        <span style={{ color: accent }}>{icon}</span>
        <div>
          <h3 className="font-display font-semibold text-sm tracking-wide" style={{ color: accent }}>{title}</h3>
          <p className="text-[10px] uppercase tracking-widest text-dim flex items-center gap-1.5">
            <span className="live-dot" /> {subtitle}
          </p>
        </div>
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

export default function MarketDashboard({
  signals, scanning, progress, onRefresh,
}: { signals: MarketSignals | null; scanning: boolean; progress: number; onRefresh: () => void }) {
  const hasData = !!signals?.rockets?.length || !!signals?.falling?.length;

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-20">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-ink">Market Intelligence</h2>
          <p className="text-xs text-dim font-mono">
            {signals?.scanned ? `${signals.scanned} stocks scanned` : "AI technical screen across the NSE universe"}
            {signals?.ts ? ` · last scanned ${ago(signals.ts)}` : ""}
          </p>
        </div>
        <button
          onClick={onRefresh}
          disabled={scanning}
          className="inline-flex items-center gap-2 text-xs font-mono px-4 py-2 rounded-lg glass border border-border hover:border-primary/50 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin" : ""}`} />
          {scanning ? "Scanning…" : "Refresh Scan"}
        </button>
      </div>

      {scanning && !hasData && (
        <div className="glass-strong rounded-2xl p-8 text-center">
          <Radar className="w-8 h-8 text-primary mx-auto mb-3 animate-spin" style={{ animationDuration: "3s" }} />
          <div className="font-display text-sm tracking-[0.3em] text-primary uppercase mb-3">Scanning the market</div>
          <div className="h-1.5 w-full max-w-md mx-auto bg-border rounded-full overflow-hidden">
            <motion.div className="h-full bg-gradient-to-r from-primary to-secondary" animate={{ width: `${progress}%` }} transition={{ duration: 0.5 }} />
          </div>
          <p className="text-xs text-dim font-mono mt-2">{progress}% · computing RSI, MACD, volume & MA signals across ~180 stocks</p>
        </div>
      )}

      {hasData && (
        <div className="flex flex-col lg:flex-row gap-6">
          <Column title="ROCKETS" subtitle="AI Spotted — Strong Buy Signals" icon={<Rocket className="w-4 h-4" />} accent="var(--bull)">
            {signals!.rockets.slice(0, 10).map((s, i) => <SignalCard key={s.ticker} stock={s} index={i} direction="up" />)}
            {!signals!.rockets.length && <p className="text-xs text-dim font-mono">No strong bullish setups right now.</p>}
          </Column>
          <Column title="MARKET RADAR" subtitle="Agent Watchlist" icon={<Radar className="w-4 h-4" />} accent="var(--gold)">
            {signals!.watchlist.slice(0, 10).map((s, i) => <SignalCard key={s.ticker} stock={s} index={i} direction="neutral" />)}
            {!signals!.watchlist.length && <p className="text-xs text-dim font-mono">Watchlist is quiet.</p>}
          </Column>
          <Column title="FALLING" subtitle="AI Spotted — Weakness Detected" icon={<TrendingDown className="w-4 h-4" />} accent="var(--bear)">
            {signals!.falling.slice(0, 10).map((s, i) => <SignalCard key={s.ticker} stock={s} index={i} direction="down" />)}
            {!signals!.falling.length && <p className="text-xs text-dim font-mono">No clear bearish setups right now.</p>}
          </Column>
        </div>
      )}
    </section>
  );
}
