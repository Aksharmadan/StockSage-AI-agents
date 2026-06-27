"use client";

import { useEffect, useRef, useState } from "react";
import { fetchPulse, type PulseIndex } from "@/lib/marketApi";

export default function MarketTicker() {
  const [indices, setIndices] = useState<PulseIndex[]>([]);
  const prev = useRef<Record<string, number>>({});
  const [flash, setFlash] = useState<Record<string, "up" | "down">>({});

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetchPulse().then((d) => {
        if (!alive) return;
        const fl: Record<string, "up" | "down"> = {};
        d.forEach((ix) => {
          const p = prev.current[ix.name];
          if (p != null && p !== ix.price) fl[ix.name] = ix.price > p ? "up" : "down";
          prev.current[ix.name] = ix.price;
        });
        setFlash(fl);
        setIndices(d);
        setTimeout(() => setFlash({}), 700);
      }).catch(() => {});
    load();
    const id = setInterval(load, 60000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  if (!indices.length) return null;
  const strip = [...indices, ...indices, ...indices];

  return (
    <div className="fixed top-[52px] inset-x-0 z-30 h-[34px] overflow-hidden flex items-center"
      style={{ background: "color-mix(in srgb, var(--bg-void) 70%, transparent)", borderTop: "1px solid var(--border-dim)", borderBottom: "1px solid var(--border-dim)" }}>
      <div className="flex gap-7 whitespace-nowrap animate-[ticker_50s_linear_infinite] will-change-transform">
        {strip.map((ix, i) => {
          const up = ix.change_percent >= 0;
          const fl = flash[ix.name];
          return (
            <span key={i} className={`inline-flex items-center gap-1.5 text-[11px] px-1 rounded ${fl === "up" ? "flash-up" : fl === "down" ? "flash-down" : ""}`}>
              <span className="font-display text-dim tracking-wide">{ix.name}</span>
              <span className="font-mono text-ink">{ix.price.toLocaleString("en-IN")}</span>
              <span className={`font-mono ${up ? "price-up" : "price-down"}`}>{up ? "▲" : "▼"}{Math.abs(ix.change_percent).toFixed(2)}%</span>
            </span>
          );
        })}
      </div>
      <style>{`@keyframes ticker { from { transform: translateX(0); } to { transform: translateX(-33.33%); } }`}</style>
    </div>
  );
}
