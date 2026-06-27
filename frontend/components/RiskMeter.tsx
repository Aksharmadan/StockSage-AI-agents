"use client";

import { motion } from "framer-motion";
import CountUp from "./CountUp";

// Semicircular gauge. Risk 1-10 → needle angle from -90° (low) to +90° (high).
export default function RiskMeter({ risk }: { risk: number }) {
  const clamped = Math.max(1, Math.min(10, risk || 5));
  const angle = -90 + ((clamped - 1) / 9) * 180;
  const zoneColor = clamped <= 3 ? "#00ff88" : clamped <= 6 ? "#f59e0b" : "#ff3366";
  const label = clamped <= 3 ? "LOW RISK" : clamped <= 6 ? "MODERATE RISK" : "HIGH RISK";

  // Arc helper
  const arc = (start: number, end: number) => {
    const r = 80;
    const cx = 100;
    const cy = 100;
    const a0 = (Math.PI * (180 - start)) / 180;
    const a1 = (Math.PI * (180 - end)) / 180;
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy - r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy - r * Math.sin(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
  };

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 120" className="w-full max-w-[260px]">
        <path d={arc(0, 60)} stroke="#00ff88" strokeWidth="14" fill="none" strokeLinecap="round" opacity={0.85} />
        <path d={arc(60, 120)} stroke="#f59e0b" strokeWidth="14" fill="none" opacity={0.85} />
        <path d={arc(120, 180)} stroke="#ff3366" strokeWidth="14" fill="none" strokeLinecap="round" opacity={0.85} />
        <motion.line
          x1="100"
          y1="100"
          x2="100"
          y2="32"
          stroke={zoneColor}
          strokeWidth="3.5"
          strokeLinecap="round"
          initial={{ rotate: -90 }}
          animate={{ rotate: angle }}
          transition={{ type: "spring", stiffness: 60, damping: 12, delay: 0.3 }}
          style={{ transformOrigin: "100px 100px" }}
        />
        <circle cx="100" cy="100" r="6" fill={zoneColor} />
      </svg>
      <div className="-mt-4 text-center">
        <div className="font-display font-bold text-5xl font-mono" style={{ color: zoneColor }}>
          <CountUp value={clamped} format={(n) => String(Math.round(n))} duration={1100} />
          <span className="text-dim text-2xl">/10</span>
        </div>
        <div className="text-xs font-mono tracking-widest mt-1" style={{ color: zoneColor }}>
          {label}
        </div>
      </div>
    </div>
  );
}
