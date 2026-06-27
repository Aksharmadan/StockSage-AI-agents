"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { SignalStock } from "@/lib/marketApi";
import MiniSparkline from "./MiniSparkline";

export default function SignalCard({ stock, index, direction }: { stock: SignalStock; index: number; direction: "up" | "down" | "neutral" }) {
  const router = useRouter();
  const up = stock.change_percent >= 0;
  const accent = direction === "up" ? "var(--bull)" : direction === "down" ? "var(--bear)" : "var(--gold)";
  const sparkDir: "up" | "down" = direction === "down" ? "down" : "up";

  const go = () => router.push(`/research/${stock.ticker}?name=${encodeURIComponent(stock.name)}`);

  return (
    <motion.button
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.05 }}
      onClick={go}
      style={{ ["--accent" as string]: accent }}
      className="group w-full text-left glass rounded-xl p-3 border border-border hover:border-[var(--accent)] hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-8px_var(--cyan-dim)] transition-all duration-200"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="font-mono font-bold text-sm text-ink">{stock.ticker}</span>
          <span className="ml-2 text-[11px] text-dim truncate">{stock.name}</span>
        </div>
        <span className={`font-mono text-xs shrink-0 ${up ? "price-up" : "price-down"}`}>
          {up ? "▲" : "▼"} {Math.abs(stock.change_percent).toFixed(2)}%
        </span>
      </div>

      <div className="my-2">
        <MiniSparkline data={stock.spark} direction={sparkDir} width={240} height={30} />
      </div>

      <div className="flex items-center justify-between gap-2">
        <span
          className="text-[10px] font-mono px-2 py-0.5 rounded-full border"
          style={{ color: accent, borderColor: accent, background: "color-mix(in srgb, var(--accent) 12%, transparent)" }}
        >
          {stock.signal_label}
        </span>
        <span className="text-[10px] font-mono text-dim">
          RSI {stock.rsi ?? "—"} · vol {stock.vol_ratio}x
        </span>
        <span className="inline-flex items-center gap-0.5 text-[10px] text-primary opacity-0 group-hover:opacity-100 transition-opacity">
          Research <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </motion.button>
  );
}
