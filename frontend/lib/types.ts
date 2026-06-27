export type AgentPhase = "idle" | "initializing" | "active" | "complete" | "error";

export interface AgentStatus {
  key: string;
  name: string;
  icon: string;
  color: string;
  phase: AgentPhase;
  currentThought: string;
  summary: string;
  durationS: number | null;
  note: string | null; // e.g. graceful-skip reason
}

export interface FeedItem {
  id: string;
  agent: string;
  agentName: string;
  type: "tool_call" | "tool_result" | "finding" | "thinking" | "complete" | "error";
  content: string;
  timestamp: string;
}

export interface ChartPoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface PriceData {
  current_price?: number;
  previous_close?: number;
  change_percent?: number;
  volume?: number;
  day_high?: number;
  day_low?: number;
  week_52_high?: number;
  week_52_low?: number;
  market_cap?: number;
  pe_ratio?: number;
  rsi_14?: number;
  ma_20?: number;
  ma_50?: number;
  ma_200?: number;
  support?: number;
  resistance?: number;
  technical_summary?: string;
  trend_direction?: string;
  [k: string]: unknown;
}

export interface KeyCatalyst {
  event: string;
  timing: string;
  impact: string;
}

export interface VerdictData {
  bull_case: string[];
  bear_case: string[];
  risk_rating: number;
  risk_explanation: string;
  key_catalysts: KeyCatalyst[];
  time_horizon: string;
  plain_english_verdict: string;
  confidence_level: string;
  // richer 7-agent synthesis
  technical_verdict?: string;
  fundamental_verdict?: string;
  catalysts_analysis?: string;
  conviction_score?: number;
  time_horizon_2weeks?: string;
  time_horizon_3months?: string;
  synthesis_failed?: boolean;
  risk_breakdown?: { factor: string; score: number; weight: number; note: string }[];
}

export interface PatternData {
  available?: boolean;
  patterns?: {
    pattern_name: string; type: string; implication?: string; reliability_pct?: number;
    price_level?: number | null; ai_explanation?: string; detected_on_date?: string;
  }[];
  support_resistance?: { level: number; type: string; strength: string; touches: number }[];
  net_bias?: string;
}

export interface NewsItem {
  headline: string;
  summary: string;
  impact: string;
  date: string;
  source_url: string;
}

export interface ResearchResult {
  ticker: string;
  company_name: string;
  price_data: PriceData;
  news_data: { items?: NewsItem[]; overall_news_sentiment?: string } | NewsItem[];
  fundamentals_data: Record<string, unknown>;
  sentiment_data: Record<string, unknown>;
  analyst_data: Record<string, unknown>;
  pattern_data: PatternData;
  datasource_data: Record<string, unknown>;
  verdict: VerdictData;
  chart: ChartPoint[];
  errors: { agent: string; error: string }[];
  cached: boolean;
}

export interface SSEEvent {
  event_type: string;
  agent: string;
  data: Record<string, unknown>;
  timestamp?: string;
}
