"use client";

import { AlertTriangle } from "lucide-react";
import type { ChartPoint } from "@/lib/types";
import { compactNum } from "@/lib/format";

export default function VolumeIntelligence({ chart }: { chart: ChartPoint[] }) {
  if (!chart?.length) return <div className="text-sm text-dim/60 font-mono">Volume data unavailable.</div>;

  const vols = chart.map((c) => c.volume || 0);
  const today = vols[vols.length - 1];
  const avg5 = vols.slice(-6, -1).reduce((a, b) => a + b, 0) / Math.max(1, vols.slice(-6, -1).length);
  const avg20 = vols.slice(-21, -1).reduce((a, b) => a + b, 0) / Math.max(1, vols.slice(-21, -1).length);
  const ratio = avg20 ? today / avg20 : 1;
  const last = chart[chart.length - 1];
  const up = last.close >= last.open;

  const trend = ratio > 1.5
    ? up ? { label: "High-volume UP day", note: "Buyers in control — accumulation signal.", color: "var(--bull)" }
         : { label: "High-volume DOWN day", note: "Sellers dominant — distribution warning.", color: "var(--bear)" }
    : ratio < 0.6 ? { label: "Low volume — indecisive", note: "Quiet tape; often precedes a bigger move.", color: "var(--gold)" }
    : { label: "Average volume", note: "Nothing unusual in participation today.", color: "var(--text-secondary)" };

  const max = Math.max(today, avg5, avg20) || 1;
  const Bar = ({ label, v, color }: { label: string; v: number; color: string }) => (
    <div className="flex items-center gap-3">
      <span className="text-[10px] font-mono text-dim w-20 shrink-0">{label}</span>
      <div className="flex-1 h-3 rounded bg-border overflow-hidden">
        <div className="h-full rounded" style={{ width: `${(v / max) * 100}%`, background: color }} />
      </div>
      <span className="text-[10px] font-mono text-ink w-14 text-right">{compactNum(v)}</span>
    </div>
  );

  return (
    <div>
      {ratio > 2 && (
        <div className="inline-flex items-center gap-1.5 text-[10px] font-mono text-accent border border-accent/40 bg-accent/10 rounded-full px-2.5 py-1 mb-3">
          <AlertTriangle className="w-3 h-3" /> VOLUME SURGE ALERT — {ratio.toFixed(1)}× average
        </div>
      )}
      <div className="space-y-2 mb-4">
        <Bar label="Today" v={today} color="var(--cyan)" />
        <Bar label="5-day avg" v={avg5} color="var(--violet)" />
        <Bar label="20-day avg" v={avg20} color="var(--text-secondary)" />
      </div>
      <div className="rounded-lg p-3" style={{ background: "var(--bg-surface)", borderLeft: `3px solid ${trend.color}` }}>
        <div className="font-display text-sm" style={{ color: trend.color }}>{trend.label} · {ratio.toFixed(1)}× avg</div>
        <p className="text-xs text-dim mt-0.5">{trend.note}</p>
      </div>
    </div>
  );
}
