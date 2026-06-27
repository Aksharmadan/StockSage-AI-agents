"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Search, PiggyBank } from "lucide-react";
import { searchFunds, getFund, type FundSearchResult, type FundDetail } from "@/lib/fundsApi";
import CountUp from "@/components/CountUp";

function NavChart({ data }: { data: { date: string; nav: number }[] }) {
  if (data.length < 2) return null;
  const W = 760, H = 200, P = 6;
  const navs = data.map((d) => d.nav);
  const min = Math.min(...navs), max = Math.max(...navs), range = max - min || 1;
  const x = (i: number) => P + (i / (data.length - 1)) * (W - P - 50);
  const y = (v: number) => H - 20 - ((v - min) / range) * (H - 36);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.nav).toFixed(1)}`).join(" ");
  const up = navs[navs.length - 1] >= navs[0];
  const color = up ? "var(--bull)" : "var(--bear)";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ height: "auto" }}>
      <defs><linearGradient id="navFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.25} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
      {[0, 0.5, 1].map((f) => {
        const v = min + range * f;
        return <g key={f}><line x1={P} x2={W - 50} y1={y(v)} y2={y(v)} stroke="var(--border-dim)" strokeDasharray="2 4" /><text x={W - 46} y={y(v) + 3} fontSize="9" fill="var(--text-secondary)" fontFamily="var(--font-mono)">{Math.round(v)}</text></g>;
      })}
      <path d={`${line} L${x(data.length - 1).toFixed(1)},${H - 20} L${x(0).toFixed(1)},${H - 20} Z`} fill="url(#navFill)" />
      <path d={line} fill="none" stroke={color} strokeWidth={1.6} />
    </svg>
  );
}

export default function FundsPage() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<FundSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [fund, setFund] = useState<FundDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (q.trim().length < 3) { setResults([]); return; }
    const t = setTimeout(() => searchFunds(q).then((r) => { setResults(r); setOpen(true); }).catch(() => {}), 200);
    return () => clearTimeout(t);
  }, [q]);

  const pick = async (f: FundSearchResult) => {
    setOpen(false); setQ(f.name); setLoading(true);
    try { setFund(await getFund(f.code)); } finally { setLoading(false); }
  };

  const R = ({ label, v }: { label: string; v: number | null }) => (
    <div className="glass rounded-xl p-4 text-center hover-lift">
      <div className="text-[10px] uppercase tracking-widest text-dim mb-1">{label} CAGR</div>
      <div className={`font-mono text-xl ${v == null ? "text-dim" : v >= 0 ? "price-up" : "price-down"}`}>
        {v == null ? "—" : <><CountUp value={v} format={(n) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`} /></>}
      </div>
    </div>
  );

  return (
    <main className="min-h-screen px-4 sm:px-6 py-5 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6 pb-3" style={{ borderBottom: "1px solid var(--border-dim)" }}>
        <Link href="/" className="flex items-center gap-2 text-dim hover:text-primary transition-colors text-sm"><ArrowLeft className="w-4 h-4" /> <span className="font-display">STOCKSAGE</span></Link>
        <h1 className="font-display font-bold text-lg text-ink flex items-center gap-2"><PiggyBank className="w-5 h-5 text-primary" /> Mutual Funds</h1>
        <span className="w-20" />
      </div>

      <div ref={box} className="relative mb-6">
        <div className="glass flex items-center gap-3 rounded-2xl px-5 py-4 border border-primary/20 focus-within:border-primary/60 transition-colors">
          <Search className="w-5 h-5 text-dim" />
          <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => results.length && setOpen(true)}
            placeholder="Search 37,000+ funds — e.g. Parag Parikh Flexi Cap, SBI Small Cap…"
            className="flex-1 bg-transparent outline-none text-ink placeholder:text-dim/70 text-sm sm:text-base" />
        </div>
        {open && results.length > 0 && (
          <div className="absolute z-30 mt-2 w-full glass-strong rounded-xl overflow-hidden border border-border max-h-80 overflow-y-auto">
            {results.map((r) => (
              <button key={r.code} onClick={() => pick(r)} className="w-full text-left px-4 py-2.5 text-sm text-ink hover:bg-primary/10 transition-colors border-b border-border/50 last:border-0">{r.name}</button>
            ))}
          </div>
        )}
      </div>

      {loading && <div className="text-sm text-dim font-mono">Loading NAV history…</div>}

      {fund?.available && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
          <div className="glass-strong rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-semibold text-ink text-lg">{fund.name}</h2>
                <p className="text-xs text-dim mt-1">{fund.fund_house} · {fund.category}</p>
              </div>
              <div className="text-right">
                <div className="font-mono text-2xl text-ink">₹<CountUp value={fund.latest_nav} format={(n) => n.toFixed(2)} /></div>
                <div className="text-[10px] font-mono text-dim">NAV · {fund.latest_date}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <R label="1Y" v={fund.returns["1y"]} />
            <R label="3Y" v={fund.returns["3y"]} />
            <R label="5Y" v={fund.returns["5y"]} />
          </div>

          <div className="glass-strong rounded-2xl p-5">
            <h3 className="font-display text-sm uppercase tracking-widest text-ink mb-3">NAV History</h3>
            <NavChart data={fund.chart} />
          </div>
          <p className="text-center text-[11px] text-dim/60">Returns are historical CAGR, not a prediction. Mutual fund investments are subject to market risks.</p>
        </motion.div>
      )}

      {fund && !fund.available && <div className="text-sm text-dim/60 font-mono">Fund NAV data unavailable.</div>}
    </main>
  );
}
