"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Plus, Trash2, Sparkles, Upload, ShieldCheck, Link2, Briefcase } from "lucide-react";
import { analyzePortfolio, fetchBrokers, ACTION_COLOR, type Holding, type PortfolioResult, type BrokerProvider } from "@/lib/portfolioApi";
import { rupee, compactRupee } from "@/lib/format";
import CountUp from "@/components/CountUp";

const STORE = "stocksage-portfolio";
const SAMPLE: Holding[] = [
  { ticker: "RELIANCE", qty: 10, avg_price: 1200 },
  { ticker: "INFY", qty: 20, avg_price: 1500 },
  { ticker: "HDFCBANK", qty: 15, avg_price: 700 },
  { ticker: "NESTLEIND", qty: 5, avg_price: 1300 },
];

export default function PortfolioPage() {
  const router = useRouter();
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [result, setResult] = useState<PortfolioResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState({ ticker: "", qty: "", avg_price: "" });
  const [csvOpen, setCsvOpen] = useState(false);
  const [csv, setCsv] = useState("");
  const [brokers, setBrokers] = useState<BrokerProvider[]>([]);

  useEffect(() => {
    try { const s = localStorage.getItem(STORE); if (s) setHoldings(JSON.parse(s)); } catch {}
    fetchBrokers().then((d) => setBrokers(d.providers)).catch(() => {});
  }, []);
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(holdings)); } catch {} }, [holdings]);

  const addRow = () => {
    const t = draft.ticker.trim().toUpperCase().replace(/\.(NS|BO)$/i, "");
    if (!t || !Number(draft.qty)) return;
    setHoldings((h) => [...h, { ticker: t, qty: Number(draft.qty), avg_price: Number(draft.avg_price) || 0 }]);
    setDraft({ ticker: "", qty: "", avg_price: "" });
  };
  const importCsv = () => {
    const parsed: Holding[] = csv.split(/\n/).map((l) => l.split(/[,\t]/).map((x) => x.trim()))
      .filter((p) => p[0] && !/ticker/i.test(p[0]))
      .map((p) => ({ ticker: p[0].toUpperCase().replace(/\.(NS|BO)$/i, ""), qty: Number(p[1]) || 0, avg_price: Number(p[2]) || 0 }))
      .filter((h) => h.ticker && h.qty);
    if (parsed.length) { setHoldings((h) => [...h, ...parsed]); setCsv(""); setCsvOpen(false); }
  };
  const analyze = async () => {
    if (!holdings.length) return;
    setLoading(true);
    try { setResult(await analyzePortfolio(holdings)); } finally { setLoading(false); }
  };

  const s = result?.summary;
  const up = (s?.pnl ?? 0) >= 0;

  return (
    <main className="min-h-screen px-4 sm:px-6 py-5 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6 pb-3" style={{ borderBottom: "1px solid var(--border-dim)" }}>
        <Link href="/" className="flex items-center gap-2 text-dim hover:text-primary transition-colors text-sm">
          <ArrowLeft className="w-4 h-4" /> <span className="font-display">STOCKSAGE</span>
        </Link>
        <h1 className="font-display font-bold text-lg text-ink flex items-center gap-2"><Briefcase className="w-5 h-5 text-primary" /> Portfolio</h1>
        <span className="text-[10px] font-mono text-dim hidden sm:flex items-center gap-1"><ShieldCheck className="w-3 h-3 text-bull" /> read-only</span>
      </div>

      {/* Holdings editor */}
      <div className="glass-strong rounded-2xl p-5 mb-5">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <h2 className="font-display text-sm uppercase tracking-widest text-ink">Your Holdings</h2>
          <div className="flex gap-2">
            <button onClick={() => setCsvOpen((v) => !v)} className="text-xs font-mono px-3 py-1.5 rounded-lg glass border border-border hover:border-primary/50 transition-colors inline-flex items-center gap-1.5"><Upload className="w-3.5 h-3.5" /> Import CSV</button>
            {!holdings.length && <button onClick={() => setHoldings(SAMPLE)} className="text-xs font-mono px-3 py-1.5 rounded-lg glass border border-border hover:border-primary/50 transition-colors">Load sample</button>}
          </div>
        </div>

        <AnimatePresence>
          {csvOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden mb-3">
              <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={4} placeholder={"Paste rows: TICKER,QTY,AVG_PRICE\nRELIANCE,10,1200\nINFY,20,1500"}
                className="w-full bg-bg-void/50 rounded-lg p-3 text-xs font-mono text-ink border border-border outline-none focus:border-primary/50" style={{ background: "var(--bg-void)" }} />
              <button onClick={importCsv} className="mt-2 text-xs font-mono px-3 py-1.5 rounded-lg bg-primary/15 border border-primary/40 text-primary">Add rows</button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* add row */}
        <div className="grid grid-cols-[1.4fr_1fr_1fr_auto] gap-2 mb-3">
          <input value={draft.ticker} onChange={(e) => setDraft({ ...draft, ticker: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addRow()} placeholder="Ticker (e.g. TCS)" className="bg-transparent rounded-lg px-3 py-2 text-sm text-ink border border-border outline-none focus:border-primary/50 font-mono uppercase" />
          <input value={draft.qty} onChange={(e) => setDraft({ ...draft, qty: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addRow()} placeholder="Qty" inputMode="decimal" className="bg-transparent rounded-lg px-3 py-2 text-sm text-ink border border-border outline-none focus:border-primary/50 font-mono" />
          <input value={draft.avg_price} onChange={(e) => setDraft({ ...draft, avg_price: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addRow()} placeholder="Avg ₹" inputMode="decimal" className="bg-transparent rounded-lg px-3 py-2 text-sm text-ink border border-border outline-none focus:border-primary/50 font-mono" />
          <button onClick={addRow} className="grid place-items-center w-10 rounded-lg bg-primary/15 border border-primary/40 text-primary hover:bg-primary/25 transition-colors"><Plus className="w-4 h-4" /></button>
        </div>

        {holdings.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {holdings.map((h, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 rounded-full glass border border-border">
                {h.ticker} · {h.qty}@₹{h.avg_price}
                <button onClick={() => setHoldings((hs) => hs.filter((_, j) => j !== i))} className="text-dim hover:text-bear"><Trash2 className="w-3 h-3" /></button>
              </span>
            ))}
          </div>
        )}

        <button onClick={analyze} disabled={!holdings.length || loading}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary/20 to-secondary/20 border border-primary/40 text-primary font-display text-sm hover:shadow-glow transition-all disabled:opacity-40">
          <Sparkles className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {loading ? "Analyzing…" : "Analyze Portfolio"}
        </button>
      </div>

      {/* Results */}
      {s && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
          {/* summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: "Current Value", node: <CountUp value={s.current_value} format={compactRupee} /> },
              { label: "Total P&L", node: <span className={up ? "price-up" : "price-down"}>{up ? "+" : "−"}<CountUp value={Math.abs(s.pnl)} format={compactRupee} /> ({s.pnl_pct}%)</span> },
              { label: "Invested", node: <CountUp value={s.invested} format={compactRupee} /> },
              { label: "Portfolio Risk", node: <span><CountUp value={s.weighted_risk} format={(n) => n.toFixed(1)} />/10</span> },
            ].map((c) => (
              <div key={c.label} className="glass-strong rounded-xl p-4 hover-lift">
                <div className="text-[10px] uppercase tracking-widest text-dim mb-1">{c.label}</div>
                <div className="font-mono text-xl text-ink">{c.node}</div>
              </div>
            ))}
          </div>

          {/* allocation + diversification */}
          <div className="glass-strong rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm uppercase tracking-widest text-ink">Allocation by Sector</h2>
              <span className="text-xs font-mono" style={{ color: s.diversification === "Concentrated" ? "var(--bear)" : s.diversification === "Moderate" ? "var(--gold)" : "var(--bull)" }}>{s.diversification}</span>
            </div>
            <div className="space-y-2">
              {s.allocation.map((a) => (
                <div key={a.sector} className="flex items-center gap-3">
                  <span className="text-xs text-ink w-28 shrink-0 truncate">{a.sector}</span>
                  <div className="flex-1 h-2.5 rounded-full bg-border overflow-hidden">
                    <motion.div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary" initial={{ width: 0 }} animate={{ width: `${a.pct}%` }} transition={{ duration: 0.7 }} />
                  </div>
                  <span className="text-[10px] font-mono text-dim w-24 text-right">{a.pct}% · {compactRupee(a.value)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* holdings table with AI actions */}
          <div className="glass-strong rounded-2xl p-5">
            <h2 className="font-display text-sm uppercase tracking-widest text-ink mb-3">Holdings · AI Verdict</h2>
            <div className="space-y-2">
              {result!.holdings.map((h, i) => (
                <motion.button key={h.ticker} onClick={() => router.push(`/research/${h.ticker}?name=${encodeURIComponent(h.name)}`)}
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                  className="w-full text-left glass rounded-xl p-3 hover-lift grid grid-cols-[1.4fr_1fr_1fr_auto] sm:grid-cols-[1.6fr_1fr_1fr_1fr_auto] items-center gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-sm text-ink">{h.ticker}</span>
                    <span className="ml-2 text-[11px] text-dim truncate hidden sm:inline">{h.name}</span>
                  </div>
                  <div className="font-mono text-xs text-dim">LTP {h.current_price ? rupee(h.current_price, 0) : "—"}</div>
                  <div className={`font-mono text-xs ${h.pnl_pct >= 0 ? "price-up" : "price-down"}`}>{h.pnl_pct >= 0 ? "+" : ""}{h.pnl_pct}%</div>
                  <div className="font-mono text-xs hidden sm:block" style={{ color: h.risk_score <= 3 ? "var(--bull)" : h.risk_score <= 6 ? "var(--gold)" : "var(--bear)" }}>risk {h.risk_score}</div>
                  <span className="text-[10px] font-mono px-2 py-1 rounded-full border justify-self-end" style={{ color: ACTION_COLOR[h.action], borderColor: ACTION_COLOR[h.action], background: `color-mix(in srgb, ${ACTION_COLOR[h.action]} 12%, transparent)` }}>{h.action}</span>
                  <p className="col-span-full text-[11px] text-dim mt-0.5">{h.reason}</p>
                </motion.button>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Connect broker (architecture ready) */}
      <div className="glass-strong rounded-2xl p-5 mt-5">
        <h2 className="font-display text-sm uppercase tracking-widest text-ink mb-1 flex items-center gap-2"><Link2 className="w-4 h-4 text-primary" /> Connect your demat</h2>
        <p className="text-xs text-dim mb-4">Auto-sync holdings, read-only. StockSage never places orders or moves money. Needs your broker API key to activate.</p>
        <div className="grid sm:grid-cols-3 gap-3">
          {brokers.map((b) => (
            <div key={b.id} className="glass rounded-xl p-3 flex items-center justify-between">
              <div><div className="text-sm text-ink">{b.name}</div><div className="text-[10px] font-mono text-dim">{b.scope}</div></div>
              <span className="text-[10px] font-mono px-2 py-1 rounded-full border border-gold/40 text-gold">soon</span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
