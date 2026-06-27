import type { AgentStatus } from "./types";

// Backend agent key -> display metadata. Order matters: this is the render order.
export const AGENT_DEFS: { key: string; name: string; icon: string; color: string; role: string }[] = [
  { key: "price_sentinel", name: "Price Sentinel", icon: "📊", color: "#00c8ff", role: "Live price & technicals" },
  { key: "pattern_recognition", name: "Pattern Recognition", icon: "📐", color: "#00ff9d", role: "Chart patterns & S/R" },
  { key: "news_hawk", name: "News Hawk", icon: "📡", color: "#6d28d9", role: "30-day news sweep" },
  { key: "fundamentals_analyst", name: "Fundamentals Analyst", icon: "📈", color: "#00ff9d", role: "Financial health" },
  { key: "datasource_intel", name: "Multi-Source Data", icon: "🛰️", color: "#00c8ff", role: "NSE & institutional" },
  { key: "sentiment_scanner", name: "Sentiment Scanner", icon: "🧭", color: "#f59e0b", role: "Retail mood" },
  { key: "analyst_tracker", name: "Analyst Tracker", icon: "🎯", color: "#ff2d6b", role: "Brokerage targets" },
  { key: "verdict_oracle", name: "Verdict Oracle", icon: "🔮", color: "#00c8ff", role: "Final synthesis" },
];

export const AGENT_KEYS = AGENT_DEFS.map((a) => a.key);

export function initialAgents(): Record<string, AgentStatus> {
  const map: Record<string, AgentStatus> = {};
  for (const def of AGENT_DEFS) {
    map[def.key] = {
      key: def.key,
      name: def.name,
      icon: def.icon,
      color: def.color,
      phase: "idle",
      currentThought: "",
      summary: "",
      durationS: null,
      note: null,
    };
  }
  return map;
}
