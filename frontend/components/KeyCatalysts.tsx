"use client";

import { motion } from "framer-motion";
import { CalendarClock } from "lucide-react";
import type { KeyCatalyst } from "@/lib/types";
import { impactColor } from "@/lib/format";

export default function KeyCatalysts({ catalysts }: { catalysts: KeyCatalyst[] }) {
  if (!catalysts?.length) {
    return <div className="text-sm text-dim/60 font-mono">No upcoming catalysts identified.</div>;
  }
  return (
    <div className="relative pl-6">
      <div className="absolute left-[7px] top-1 bottom-1 w-px bg-border" />
      <div className="space-y-4">
        {catalysts.map((c, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: 10 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="relative"
          >
            <span
              className="absolute -left-[22px] top-1 w-3.5 h-3.5 rounded-full border-2 border-bg"
              style={{ background: impactColor(c.impact) }}
            />
            <div className="flex items-center gap-2 text-xs font-mono text-dim mb-0.5">
              <CalendarClock className="w-3.5 h-3.5" />
              {c.timing}
              <span className="px-1.5 py-0.5 rounded text-[10px] uppercase" style={{ color: impactColor(c.impact), background: `${impactColor(c.impact)}1a` }}>
                {c.impact}
              </span>
            </div>
            <div className="text-sm text-ink/90">{c.event}</div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
