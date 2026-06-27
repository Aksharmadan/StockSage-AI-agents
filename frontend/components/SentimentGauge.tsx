"use client";

import { motion } from "framer-motion";
import { MessagesSquare } from "lucide-react";

export default function SentimentGauge({ data }: { data: Record<string, unknown> }) {
  const score = typeof data?.sentiment_score === "number" ? (data.sentiment_score as number) : 0;
  const overall = (data?.overall_sentiment as string) || "neutral";
  const hype = (data?.hype_level as string) || "low";
  const reddit = (data?.reddit_mentions as number) ?? 0;
  const available = data?.available !== false;

  const pct = ((Math.max(-10, Math.min(10, score)) + 10) / 20) * 100;
  const color = score > 1 ? "#00ff88" : score < -1 ? "#ff3366" : "#f59e0b";

  if (!available) {
    return <div className="text-sm text-dim/60 font-mono">Sentiment unavailable — add Reddit/Tavily keys to enable.</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-2xl font-bold" style={{ color }}>
            {score > 0 ? `+${score}` : score}
          </span>
          <span className="text-sm uppercase tracking-wide" style={{ color }}>
            {overall}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-dim font-mono">
          <MessagesSquare className="w-3.5 h-3.5" /> {reddit} Reddit mentions
        </div>
      </div>

      <div className="relative h-3 rounded-full overflow-hidden" style={{ background: "linear-gradient(90deg,#ff3366,#f59e0b,#00ff88)" }}>
        <motion.div
          className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-bg"
          style={{ background: color, boxShadow: `0 0 12px ${color}` }}
          initial={{ left: "50%" }}
          whileInView={{ left: `${pct}%` }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 60, damping: 14, delay: 0.2 }}
        />
      </div>
      <div className="flex justify-between mt-1 text-[10px] font-mono text-dim/60">
        <span>−10 max fear</span>
        <span>hype: {hype}</span>
        <span>+10 max greed</span>
      </div>
    </div>
  );
}
