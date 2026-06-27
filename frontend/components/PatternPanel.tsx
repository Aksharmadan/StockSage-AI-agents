"use client";

import { motion } from "framer-motion";
import { Activity } from "lucide-react";

interface Pattern {
  pattern_name: string;
  type: string;
  implication?: string;
  reliability_pct?: number;
  price_level?: number | null;
  ai_explanation?: string;
  detected_on_date?: string;
}

function color(type: string) {
  const t = (type || "").toLowerCase();
  return t.includes("bull") ? "var(--bull)" : t.includes("bear") ? "var(--bear)" : "var(--gold)";
}

export default function PatternPanel({ patterns }: { patterns: Pattern[] }) {
  if (!patterns?.length) {
    return <div className="text-sm text-dim/60 font-mono">No notable chart patterns detected right now.</div>;
  }
  const sorted = [...patterns].sort((a, b) => (b.reliability_pct || 0) - (a.reliability_pct || 0));
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {sorted.map((p, i) => {
        const c = color(p.type);
        const important = (p.reliability_pct || 0) >= 70;
        return (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.05 }}
            className="rounded-lg p-3.5"
            style={{ background: "var(--bg-surface)", border: `1px solid ${important ? c : "var(--border-dim)"}` }}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="flex items-center gap-1.5 font-display text-sm text-ink">
                <Activity className="w-3.5 h-3.5" style={{ color: c }} />
                {p.pattern_name}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded" style={{ color: c, background: `color-mix(in srgb, ${c} 12%, transparent)` }}>
                {(p.implication || p.type || "").toUpperCase()}
              </span>
            </div>
            <div className="flex items-center gap-3 mb-1.5">
              <div className="flex-1 h-1 rounded-full bg-border overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${p.reliability_pct || 50}%`, background: c }} />
              </div>
              <span className="text-[10px] font-mono text-dim">{p.reliability_pct || 50}% reliable</span>
            </div>
            <p className="text-xs text-dim leading-snug">{p.ai_explanation}</p>
            {p.price_level ? <p className="text-[10px] font-mono text-dim/70 mt-1">Level: ₹{p.price_level}</p> : null}
          </motion.div>
        );
      })}
    </div>
  );
}
