"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Filter, SlidersHorizontal } from "lucide-react";
import { runScreen, type ScreenResult } from "@/lib/marketApi";
import { rupee } from "@/lib/format";

const SECTORS = ["", "IT", "Banking", "Finance", "Auto", "Pharma", "Healthcare", "FMCG", "Oil & Gas", "Power", "Metals", "Cement", "Capital Goods", "Defence", "Realty", "Chemicals", "Telecom", "Retail", "Consumer Durables", "Internet"];

const PRESETS: { label: string; filters: Record<string, unknown> }[] = [
  { label: "Oversold bounce", filters: { max_rsi: 40, min_change: 0, sort: "bull_score" } },
  { label: "Strong momentum", filters: { min_rsi: 55, min_change: 1, min_vol_ratio: 1.5, sort: "change_percent" } },
  { label: "Volume surge", filters: { min_vol_ratio: 2, sort: "vol_ratio" } },
  { label: "Bullish setups", filters: { min_bull: 4, sort: "bull_score" } },
  { label: "Weak / falling", filters: { min_bear: 4, sort: "bear_score" } },
];

export default function ScreenPage() {
  const router = useRouter();
  const [f, setF] = useState<Record<string, string>>({ sort: "bull_score" });
  const [res, setRes] = useState<ScreenResult | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async (preset?: Record<string, unknown>) => {
    setLoading(true);
    const filters = preset || Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
    if (preset) setF({ sort: String(preset.sort || "bull_score") });
    try { setRes(await runScreen(filters)); } finally { setLoading(false); }
  };

  const Field = ({ k, ph }: { k: string; ph: string }) => (
    <input value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={ph} inputMode="decimal"
      className="bg-transparent rounded-lg px-3 py-2 text-xs text-ink border border-border outline-none focus:border-primary/50 font-mono w-full" />
  );

  return (
    <main className="min-h-screen px-4 sm:px-6 py-5 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6 pb-3" style={{ borderBottom: "1px solid var(--border-dim)" }}>
        <Link href="/" className="flex items-center gap-2 text-dim hover:text-primary transition-colors text-sm">
          <ArrowLeft className="w-4 h-4" /> <span className="font-display">STOCKSAGE</span>
        </Link>
        <h1 className="font-display font-bold text-lg text-ink flex items-center gap-2"><SlidersHorizontal className="w-5 h-5 text-primary" /> Custom Screener</h1>
        <span className="w-20" />
      </div>

      {/* presets */}
      <div className="flex flex-wrap gap-2 mb-4">
        {PRESETS.map((p) => (
          <button key={p.label} onClick={() => run(p.filters)} className="text-xs font-mono px-3 py-1.5 rounded-full glass border border-border hover:border-primary/50 hover:text-primary transition-colors">
            {p.label}
          </button>
        ))}
      </div>

      {/* filters */}
      <div className="glass-strong rounded-2xl p-5 mb-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="text-[10px] uppercase tracking-widest text-dim">Sector
            <select value={f.sector || ""} onChange={(e) => setF({ ...f, sector: e.target.value })}
              className="mt-1 w-full bg-transparent rounded-lg px-3 py-2 text-xs text-ink border border-border outline-none focus:border-primary/50 font-mono" style={{ background: "var(--bg-surface)" }}>
              {SECTORS.map((s) => <option key={s} value={s} style={{ background: "var(--bg-surface)" }}>{s || "Any sector"}</option>)}
            </select>
          </label>
          <label className="text-[10px] uppercase tracking-widest text-dim">RSI min<div className="mt-1"><Field k="min_rsi" ph="e.g. 30" /></div></label>
          <label className="text-[10px] uppercase tracking-widest text-dim">RSI max<div className="mt-1"><Field k="max_rsi" ph="e.g. 70" /></div></label>
          <label className="text-[10px] uppercase tracking-widest text-dim">Min vol ratio<div className="mt-1"><Field k="min_vol_ratio" ph="e.g. 1.5" /></div></label>
          <label className="text-[10px] uppercase tracking-widest text-dim">Day change min %<div className="mt-1"><Field k="min_change" ph="e.g. 0" /></div></label>
          <label className="text-[10px] uppercase tracking-widest text-dim">Day change max %<div className="mt-1"><Field k="max_change" ph="e.g. 5" /></div></label>
          <label className="text-[10px] uppercase tracking-widest text-dim">Min bull score<div className="mt-1"><Field k="min_bull" ph="0-6" /></div></label>
          <label className="text-[10px] uppercase tracking-widest text-dim">Sort by
            <select value={f.sort || "bull_score"} onChange={(e) => setF({ ...f, sort: e.target.value })}
              className="mt-1 w-full bg-transparent rounded-lg px-3 py-2 text-xs text-ink border border-border outline-none focus:border-primary/50 font-mono" style={{ background: "var(--bg-surface)" }}>
              {["bull_score", "bear_score", "change_percent", "vol_ratio", "rsi"].map((s) => <option key={s} value={s} style={{ background: "var(--bg-surface)" }}>{s}</option>)}
            </select>
          </label>
        </div>
        <button onClick={() => run()} disabled={loading}
          className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary/20 to-secondary/20 border border-primary/40 text-primary font-display text-sm hover:shadow-glow transition-all disabled:opacity-40">
          <Filter className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {loading ? "Screening…" : "Run Screen"}
        </button>
      </div>

      {/* results */}
      {res && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-strong rounded-2xl p-5">
          {res.status === "scanning" ? (
            <div className="text-sm text-dim font-mono">Market scan warming up ({res.progress || 0}%) — run again in a few seconds.</div>
          ) : (
            <>
              <div className="text-xs text-dim font-mono mb-3">{res.count} matches of {res.total_scanned} scanned</div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead><tr className="text-dim text-[10px] uppercase tracking-wide">
                    <th className="text-left font-normal py-2 pr-2">Stock</th><th className="text-right font-normal px-2">Price</th>
                    <th className="text-right font-normal px-2">Day</th><th className="text-right font-normal px-2">RSI</th>
                    <th className="text-right font-normal px-2">Vol</th><th className="text-right font-normal px-2">Signal</th>
                  </tr></thead>
                  <tbody>
                    {res.results.map((r) => (
                      <tr key={r.ticker} onClick={() => router.push(`/research/${r.ticker}?name=${encodeURIComponent(r.name)}`)}
                        className="border-t border-border cursor-pointer hover:bg-primary/5 transition-colors">
                        <td className="py-2 pr-2"><span className="font-mono font-bold text-ink">{r.ticker}</span><span className="ml-2 text-[11px] text-dim hidden sm:inline">{r.name}</span></td>
                        <td className="text-right font-mono px-2 text-ink/80">{r.price ? rupee(r.price, 0) : "—"}</td>
                        <td className={`text-right font-mono px-2 ${r.change_percent >= 0 ? "price-up" : "price-down"}`}>{r.change_percent >= 0 ? "+" : ""}{r.change_percent}%</td>
                        <td className="text-right font-mono px-2 text-ink/80">{r.rsi ?? "—"}</td>
                        <td className="text-right font-mono px-2 text-dim">{r.vol_ratio}x</td>
                        <td className="text-right px-2"><span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-gold/40 text-gold">{r.signal_label}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </motion.div>
      )}
    </main>
  );
}
