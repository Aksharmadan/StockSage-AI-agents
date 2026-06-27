"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import { ScanLine, ArrowRight } from "lucide-react";

const QUICK = [
  { t: "RELIANCE", n: "Reliance Industries" },
  { t: "TCS", n: "Tata Consultancy Services" },
  { t: "INFY", n: "Infosys" },
  { t: "HDFCBANK", n: "HDFC Bank" },
  { t: "ICICIBANK", n: "ICICI Bank" },
  { t: "BAJFINANCE", n: "Bajaj Finance" },
];

const FEATURES = ["⚡ 6 Parallel Agents", "📡 Live Streaming", "🧠 Deep Research"];

export default function SearchHero() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);

  const go = (raw?: string) => {
    const q = (raw ?? value).trim();
    if (!q) return;
    const ticker = q.toUpperCase().replace(/\s+/g, "").replace(/\.(NS|BO)$/i, "");
    const known = QUICK.find((k) => k.t === ticker);
    const params = known ? `?name=${encodeURIComponent(known.n)}` : "";
    router.push(`/research/${ticker}${params}`);
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-6 text-center">
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <h1 className="font-display font-bold tracking-tight text-6xl sm:text-7xl">
          <span className="text-gradient">STOCKSAGE</span>
        </h1>
        <div className="mx-auto mt-3 h-[2px] w-40 bg-gradient-to-r from-transparent via-primary to-transparent" />
        <p className="mt-5 text-dim text-base sm:text-lg font-body">
          6 AI agents. Every angle. Real answers.
        </p>
      </motion.div>

      <motion.form
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.12 }}
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className="mt-10"
      >
        <div
          className={`glass flex items-center gap-3 rounded-2xl px-5 py-4 transition-all duration-300 ${
            focused ? "shadow-glow-lg border-primary/60" : "border-primary/20"
          }`}
          style={{ borderWidth: 1 }}
        >
          <input
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Enter any NSE/BSE stock... Reliance, Infosys, HDFC Bank"
            className="flex-1 bg-transparent outline-none text-ink placeholder:text-dim/70 font-body text-base sm:text-lg"
          />
          <ScanLine className={`w-5 h-5 ${focused ? "text-primary animate-slow-pulse" : "text-dim"}`} />
          <button
            type="submit"
            aria-label="Research"
            className="grid place-items-center w-10 h-10 rounded-xl bg-primary/15 hover:bg-primary/30 border border-primary/40 transition-colors"
          >
            <ArrowRight className="w-5 h-5 text-primary" />
          </button>
        </div>
      </motion.form>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.24 }}
        className="mt-5 flex flex-wrap justify-center gap-2"
      >
        {QUICK.map((q) => (
          <button
            key={q.t}
            onClick={() => go(q.t)}
            className="font-mono text-xs tracking-wide px-3 py-1.5 rounded-full border border-border bg-surface/60 text-dim hover:text-primary hover:border-primary/50 transition-colors"
          >
            {q.t}
          </button>
        ))}
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.36 }}
        className="mt-10 flex flex-wrap justify-center gap-3"
      >
        {FEATURES.map((f) => (
          <div key={f} className="glass rounded-full px-4 py-2 text-sm text-dim">
            {f}
          </div>
        ))}
      </motion.div>

      <p className="mt-10 text-xs text-dim/60 max-w-md mx-auto">
        Research synthesis, not financial advice. StockSage summarizes public data — always do your own diligence.
      </p>
    </div>
  );
}
