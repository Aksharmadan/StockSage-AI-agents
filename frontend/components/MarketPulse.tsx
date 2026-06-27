"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { fetchPulse, type PulseIndex } from "@/lib/marketApi";

export default function MarketPulse() {
  const [indices, setIndices] = useState<PulseIndex[]>([]);

  useEffect(() => {
    let alive = true;
    const load = () => fetchPulse().then((d) => alive && setIndices(d)).catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  if (!indices.length) return null;
  const strip = [...indices, ...indices, ...indices]; // repeat for seamless loop

  return (
    <div className="relative overflow-hidden w-full glass rounded-full py-2 no-scrollbar">
      <div className="absolute left-0 top-0 bottom-0 w-12 z-10 bg-gradient-to-r from-[var(--bg-base)] to-transparent pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-12 z-10 bg-gradient-to-l from-[var(--bg-base)] to-transparent pointer-events-none" />
      <motion.div
        className="flex gap-8 whitespace-nowrap px-6"
        animate={{ x: ["0%", "-33.33%"] }}
        transition={{ duration: 28, ease: "linear", repeat: Infinity }}
      >
        {strip.map((ix, i) => {
          const up = ix.change_percent >= 0;
          return (
            <span key={i} className="inline-flex items-center gap-2 text-xs">
              <span className="live-dot" />
              <span className="font-display text-dim">{ix.name}</span>
              <span className="font-mono text-ink">{ix.price.toLocaleString("en-IN")}</span>
              <span className={`font-mono ${up ? "price-up" : "price-down"}`}>
                {up ? "▲" : "▼"} {Math.abs(ix.change_percent).toFixed(2)}%
              </span>
            </span>
          );
        })}
      </motion.div>
    </div>
  );
}
