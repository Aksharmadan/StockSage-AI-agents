"use client";

import { motion } from "framer-motion";
import {
  BarChart3, Shapes, Radio, LineChart, Satellite, Compass, Target, Gem, Loader2, Check, AlertTriangle, Circle,
} from "lucide-react";
import type { AgentStatus } from "@/lib/types";
import StreamingText from "./StreamingText";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  price_sentinel: BarChart3,
  pattern_recognition: Shapes,
  news_hawk: Radio,
  fundamentals_analyst: LineChart,
  datasource_intel: Satellite,
  sentiment_scanner: Compass,
  analyst_tracker: Target,
  verdict_oracle: Gem,
};

const PHASE_LABEL: Record<string, string> = {
  idle: "IDLE", initializing: "INITIALIZING", active: "ACTIVE", complete: "COMPLETE", error: "ERROR",
};

function badge(phase: string) {
  switch (phase) {
    case "active": return "text-primary bg-primary/15 border-primary/50";
    case "initializing": return "text-accent bg-accent/15 border-accent/50 animate-slow-pulse";
    case "complete": return "text-bull bg-bull/15 border-bull/50";
    case "error": return "text-bear bg-bear/15 border-bear/50";
    default: return "text-dim bg-white/5 border-border";
  }
}

function Corners({ color }: { color: string }) {
  const base: React.CSSProperties = { position: "absolute", width: 12, height: 12, transition: "border-color 0.3s" };
  const c = `2px solid ${color}`;
  return (
    <>
      <span style={{ ...base, top: -1, left: -1, borderTop: c, borderLeft: c }} />
      <span style={{ ...base, top: -1, right: -1, borderTop: c, borderRight: c }} />
      <span style={{ ...base, bottom: -1, left: -1, borderBottom: c, borderLeft: c }} />
      <span style={{ ...base, bottom: -1, right: -1, borderBottom: c, borderRight: c }} />
    </>
  );
}

export default function AgentCard({ agent, index }: { agent: AgentStatus; index: number }) {
  const active = agent.phase === "active";
  const isError = agent.phase === "error";
  const skipped = agent.phase === "complete" && !!agent.note;
  const Icon = ICONS[agent.key] || Circle;
  const cornerColor = active ? "var(--cyan)" : agent.phase === "complete" ? "var(--bull)" : isError ? "var(--bear)" : "var(--border-glow)";

  return (
    <motion.div
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06 }}
      className="relative glass rounded-md p-3.5 overflow-hidden"
      style={{ border: "1px solid var(--border-dim)" }}
    >
      <Corners color={cornerColor} />
      {active && <div className="absolute inset-0 radar-sweep pointer-events-none" />}
      {agent.phase === "complete" && !skipped && (
        <motion.div
          key="done-burst"
          initial={{ opacity: 0.7, scale: 0.92 }}
          animate={{ opacity: 0, scale: 1.12 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="absolute inset-0 rounded-md pointer-events-none"
          style={{ boxShadow: "0 0 0 2px var(--bull), 0 0 22px var(--bull-dim)" }}
        />
      )}

      <div className="relative flex items-center gap-3">
        <div className="grid place-items-center w-9 h-9 rounded shrink-0"
          style={{ background: `${agent.color}1a`, border: `1px solid ${agent.color}55`, color: agent.color }}>
          <Icon className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-medium text-sm text-ink truncate">{agent.name}</h3>
            <span className={`shrink-0 text-[10px] font-mono tracking-wider px-2 py-0.5 rounded-full border ${badge(agent.phase)}`}>
              <span className="inline-flex items-center gap-1">
                {active && <Loader2 className="w-2.5 h-2.5 animate-spin" />}
                {agent.phase === "complete" && !skipped && <Check className="w-2.5 h-2.5" />}
                {(isError || skipped) && <AlertTriangle className="w-2.5 h-2.5" />}
                {agent.phase === "idle" && <Circle className="w-2.5 h-2.5" />}
                {skipped ? "SKIPPED" : PHASE_LABEL[agent.phase]}
              </span>
            </span>
          </div>

          <div className="mt-1.5 min-h-[18px] text-xs text-dim font-mono leading-snug">
            {active && agent.currentThought ? (
              <StreamingText text={agent.currentThought} />
            ) : agent.phase === "complete" ? (
              <span className="text-ink/80">{agent.summary || agent.note}</span>
            ) : isError ? (
              <span className="text-bear/90">{agent.note || "Failed"}</span>
            ) : (
              <span className="text-dim/50">Standing by…</span>
            )}
          </div>

          {agent.phase === "complete" && agent.durationS != null && (
            <div className="mt-1 text-[10px] font-mono text-dim/60">Completed in {agent.durationS}s</div>
          )}
          {skipped && <div className="mt-1 text-[10px] font-mono text-accent/70">{agent.note}</div>}
        </div>
      </div>
    </motion.div>
  );
}
