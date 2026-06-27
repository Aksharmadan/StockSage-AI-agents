import { API_BASE } from "./api";

export interface Holding { ticker: string; qty: number; avg_price: number }

export interface AnalyzedHolding extends Holding {
  name: string; sector: string; current_price: number | null;
  invested: number; current_value: number; pnl: number; pnl_pct: number;
  day_change_pct: number | null; risk_score: number; rsi: number | null;
  trend?: string; action: string; action_stance: string; reason: string;
}

export interface PortfolioSummary {
  invested: number; current_value: number; pnl: number; pnl_pct: number;
  weighted_risk: number; holdings_count: number; diversification: string;
  top_sector_weight: number; allocation: { sector: string; value: number; pct: number }[];
  action_counts: Record<string, number>;
}

export interface PortfolioResult { holdings: AnalyzedHolding[]; summary: PortfolioSummary }

export async function analyzePortfolio(holdings: Holding[]): Promise<PortfolioResult> {
  const res = await fetch(`${API_BASE}/api/portfolio/analyze`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ holdings }),
  });
  if (!res.ok) throw new Error(`portfolio analyze ${res.status}`);
  return res.json();
}

export interface BrokerProvider { id: string; name: string; status: string; scope: string }
export const fetchBrokers = () =>
  fetch(`${API_BASE}/api/broker/providers`).then((r) => r.json() as Promise<{ note: string; providers: BrokerProvider[] }>);

export const ACTION_COLOR: Record<string, string> = {
  ADD: "var(--bull)", HOLD: "var(--cyan)", TRIM: "var(--gold)", REDUCE: "var(--bear)", REVIEW: "var(--bear)",
};
