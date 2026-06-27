"use client";

import type { PriceData } from "@/lib/types";
import { compactNum, compactRupee, num, rupee } from "@/lib/format";
import CountUp from "./CountUp";

export default function QuickStats({ price }: { price: PriceData }) {
  const stats: { label: string; value?: number; fmt: (n: number) => string }[] = [
    { label: "P/E Ratio", value: price.pe_ratio, fmt: (n) => num(n) },
    { label: "Market Cap", value: price.market_cap, fmt: (n) => compactRupee(n) },
    { label: "52W High", value: price.week_52_high, fmt: (n) => rupee(n) },
    { label: "52W Low", value: price.week_52_low, fmt: (n) => rupee(n) },
    { label: "RSI (14)", value: price.rsi_14, fmt: (n) => num(n, 1) },
    { label: "Volume", value: price.volume, fmt: (n) => compactNum(n) },
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
      {stats.map((s) => (
        <div key={s.label} className="glass rounded-lg px-3 py-2.5 text-center hover:border-primary/40 transition-colors">
          <div className="text-[10px] uppercase tracking-widest text-dim mb-1">{s.label}</div>
          <div className="font-mono text-sm text-ink">
            {typeof s.value === "number" ? <CountUp value={s.value} format={s.fmt} /> : "—"}
          </div>
        </div>
      ))}
    </div>
  );
}
