import { API_BASE } from "./api";

export interface SignalStock {
  ticker: string;
  name: string;
  sector: string;
  price: number;
  change_percent: number;
  bull_score: number;
  bear_score: number;
  signal_label: string;
  rsi: number | null;
  vol_ratio: number;
  spark: (number | null)[];
}

export interface MarketSignals {
  rockets: SignalStock[];
  falling: SignalStock[];
  watchlist: SignalStock[];
  scanned: number;
  total: number;
  ts: number | null;
  cached?: boolean;
  status?: string;
  progress?: number;
}

export interface PulseIndex {
  name: string;
  price: number;
  change_percent: number;
}

export interface SearchResult {
  ticker: string;
  name: string;
  sector: string;
}

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json();
}

export const fetchSignals = (refresh = false) =>
  getJSON<MarketSignals>(`/api/market-signals${refresh ? "?refresh=true" : ""}`);

export const fetchScanStatus = () =>
  getJSON<{ running: boolean; progress: number; scanned: number; total: number; last_scan_ts: number | null }>(
    "/api/market-signals/status"
  );

export const fetchPulse = () => getJSON<{ indices: PulseIndex[] }>("/api/market-pulse").then((d) => d.indices);

export const fetchSearch = (q: string) =>
  getJSON<{ results: SearchResult[] }>(`/api/search?q=${encodeURIComponent(q)}`).then((d) => d.results);

export interface ScreenResult {
  status: string;
  count?: number;
  total_scanned?: number;
  results: SignalStock[];
  progress?: number;
}

export async function runScreen(filters: Record<string, unknown>): Promise<ScreenResult> {
  const res = await fetch(`${API_BASE}/api/screen`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(filters),
  });
  if (!res.ok) throw new Error(`screen ${res.status}`);
  return res.json();
}
