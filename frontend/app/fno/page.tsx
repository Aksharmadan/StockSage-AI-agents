"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Activity, Info } from "lucide-react";
import { fnoWatch } from "@/lib/fundsApi";
import type { SignalStock } from "@/lib/marketApi";
import { rupee } from "@/lib/format";

export default function FnoPage() {
  const router = useRouter();
  const [active, setActive] = useState<SignalStock[]>([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fnoWatch().then((d) => { setActive(d.active || []); setNote(d.note || ""); }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen px-4 sm:px-6 py-5 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6 pb-3" style={{ borderBottom: "1px solid var(--border-dim)" }}>
        <Link href="/" className="flex items-center gap-2 text-dim hover:text-primary transition-colors text-sm"><ArrowLeft className="w-4 h-4" /> <span className="font-display">STOCKSAGE</span></Link>
        <h1 className="font-display font-bold text-lg text-ink flex items-center gap-2"><Activity className="w-5 h-5 text-primary" /> F&O Watch</h1>
        <span className="w-20" />
      </div>

      <div className="glass rounded-xl p-3 mb-5 flex items-start gap-2 text-xs text-dim">
        <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <span>{note || "Most active derivatives candidates by volume + volatility. Live option chains (OI/PCR/strikes) require NSE access."}</span>
      </div>

      {loading ? (
        <div className="text-sm text-dim font-mono">Loading derivatives watch…</div>
      ) : !active.length ? (
        <div className="glass-strong rounded-2xl p-6 text-center text-sm text-dim font-mono">Run a market scan first (home → Refresh Scan), then return here.</div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-strong rounded-2xl p-5">
          <h2 className="font-display text-sm uppercase tracking-widest text-ink mb-1">Most Active · F&O Candidates</h2>
          <p className="text-[11px] text-dim mb-3">Ranked by volume surge + volatility — where the action (and option premium) is.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-dim text-[10px] uppercase tracking-wide">
                <th className="text-left font-normal py-2 pr-2">Stock</th><th className="text-right font-normal px-2">Price</th>
                <th className="text-right font-normal px-2">Day</th><th className="text-right font-normal px-2">Vol surge</th>
                <th className="text-right font-normal px-2">RSI</th><th className="text-right font-normal px-2">Signal</th>
              </tr></thead>
              <tbody>
                {active.map((r) => (
                  <tr key={r.ticker} onClick={() => router.push(`/research/${r.ticker}?name=${encodeURIComponent(r.name)}`)}
                    className="border-t border-border cursor-pointer hover:bg-primary/5 transition-colors">
                    <td className="py-2 pr-2"><span className="font-mono font-bold text-ink">{r.ticker}</span><span className="ml-2 text-[11px] text-dim hidden sm:inline">{r.name}</span></td>
                    <td className="text-right font-mono px-2 text-ink/80">{r.price ? rupee(r.price, 0) : "—"}</td>
                    <td className={`text-right font-mono px-2 ${r.change_percent >= 0 ? "price-up" : "price-down"}`}>{r.change_percent >= 0 ? "+" : ""}{r.change_percent}%</td>
                    <td className="text-right font-mono px-2" style={{ color: r.vol_ratio >= 2 ? "var(--accent)" : "var(--text-secondary)" }}>{r.vol_ratio}x</td>
                    <td className="text-right font-mono px-2 text-ink/80">{r.rsi ?? "—"}</td>
                    <td className="text-right px-2"><span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-gold/40 text-gold">{r.signal_label}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </main>
  );
}
