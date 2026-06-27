import { API_BASE } from "./api";
import type { SignalStock } from "./marketApi";

export interface FundSearchResult { code: number; name: string }
export interface FundDetail {
  available: boolean;
  code: string; name: string; category: string; fund_house: string;
  latest_nav: number; latest_date: string;
  returns: { "1y": number | null; "3y": number | null; "5y": number | null };
  chart: { date: string; nav: number }[];
}

export const searchFunds = (q: string) =>
  fetch(`${API_BASE}/api/funds/search?q=${encodeURIComponent(q)}`).then((r) => r.json() as Promise<{ results: FundSearchResult[] }>).then((d) => d.results);

export const getFund = (code: number | string) =>
  fetch(`${API_BASE}/api/funds/${code}`).then((r) => r.json() as Promise<FundDetail>);

export const fnoWatch = () =>
  fetch(`${API_BASE}/api/fno`).then((r) => r.json() as Promise<{ note: string; active: SignalStock[]; available: boolean }>);
