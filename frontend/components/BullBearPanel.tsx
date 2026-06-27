"use client";

import { motion } from "framer-motion";
import { TrendingUp, TrendingDown } from "lucide-react";

export default function BullBearPanel({ bull, bear }: { bull: string[]; bear: string[] }) {
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="rounded-xl p-5 border border-bull/30" style={{ background: "rgba(0,255,136,0.05)" }}>
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-5 h-5 text-bull" />
          <h3 className="font-display font-semibold text-bull tracking-wide">🟢 BULL CASE</h3>
        </div>
        <div className="space-y-3">
          {(bull?.length ? bull : ["No bull arguments available."]).map((b, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="rounded-lg p-3 bg-bull/10 border border-bull/20 text-sm text-ink/90 leading-relaxed"
            >
              <span className="font-mono text-bull/80 mr-2">{String(i + 1).padStart(2, "0")}</span>
              {b}
            </motion.div>
          ))}
        </div>
      </div>

      <div className="rounded-xl p-5 border border-bear/30" style={{ background: "rgba(255,51,102,0.05)" }}>
        <div className="flex items-center gap-2 mb-4">
          <TrendingDown className="w-5 h-5 text-bear" />
          <h3 className="font-display font-semibold text-bear tracking-wide">🔴 BEAR CASE</h3>
        </div>
        <div className="space-y-3">
          {(bear?.length ? bear : ["No bear arguments available."]).map((b, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="rounded-lg p-3 bg-bear/10 border border-bear/20 text-sm text-ink/90 leading-relaxed"
            >
              <span className="font-mono text-bear/80 mr-2">{String(i + 1).padStart(2, "0")}</span>
              {b}
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
