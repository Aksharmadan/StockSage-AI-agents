"use client";

import { num, compactNum } from "@/lib/format";

function Trend({ vals }: { vals: (number | null)[] }) {
  const nums = (vals || []).filter((v): v is number => typeof v === "number");
  if (nums.length < 2) return null;
  const max = Math.max(...nums.map(Math.abs)) || 1;
  return (
    <span className="inline-flex items-end gap-0.5 h-4 ml-2 align-middle">
      {nums.map((v, i) => (
        <span key={i} className="w-1 rounded-sm" style={{ height: `${Math.max(10, (Math.abs(v) / max) * 100)}%`, background: i === nums.length - 1 ? "var(--cyan)" : "var(--text-secondary)" }} />
      ))}
    </span>
  );
}

export default function DeepFundamentals({ fundamentals, health }: { fundamentals: Record<string, unknown>; health: Record<string, unknown> }) {
  const f = fundamentals || {};
  const h = health || {};
  const quarters = (f.quarters as string[]) || [];
  const rows: { label: string; key: string; fmt?: (n: number) => string }[] = [
    { label: "Revenue (₹Cr)", key: "revenue_last_4q", fmt: (n) => compactNum(n) },
    { label: "Net Profit (₹Cr)", key: "net_profit_last_4q", fmt: (n) => compactNum(n) },
    { label: "EPS (₹)", key: "eps_last_4q", fmt: (n) => num(n, 1) },
    { label: "OPM %", key: "opm_last_4q", fmt: (n) => `${num(n, 0)}%` },
  ];
  const hasQuarters = quarters.length > 0;

  const ratios: { label: string; value: string | number | null }[] = [
    { label: "Stock P/E", value: f.stock_pe as number },
    { label: "P/B", value: (h.price_to_book ?? null) as number },
    { label: "ROE %", value: f.roe_pct as number },
    { label: "ROCE %", value: f.roce_pct as number },
    { label: "Div Yield %", value: f.dividend_yield_pct as number },
    { label: "Book Value", value: f.book_value as number },
    { label: "Piotroski", value: h.piotroski_fscore != null ? `${h.piotroski_fscore}/9` : null },
    { label: "Altman-Z", value: (h.altman_z as { score?: number; zone?: string })?.score != null ? `${(h.altman_z as { score?: number }).score} (${(h.altman_z as { zone?: string }).zone})` : null },
    { label: "Earnings Growth", value: h.earnings_growth_pct != null ? `${h.earnings_growth_pct}%` : null },
  ];

  const shp = [
    { label: "Promoters", value: f.promoter_holding_pct as number, trend: f.promoter_holding_trend as number[] },
    { label: "FII", value: f.fii_holding_pct as number, trend: f.fii_holding_trend as number[] },
    { label: "DII", value: f.dii_holding_pct as number },
  ].filter((s) => typeof s.value === "number");

  if (!hasQuarters && ratios.every((r) => r.value == null) && !shp.length)
    return <div className="text-sm text-dim/60 font-mono">Deep fundamentals unavailable for this ticker.</div>;

  return (
    <div className="space-y-5">
      {hasQuarters && (
        <div>
          <div className="text-[10px] uppercase tracking-widest text-dim mb-2">Quarterly Results (last 4)</div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-dim">
                  <th className="text-left font-normal py-1.5 pr-2">Metric</th>
                  {quarters.map((q) => <th key={q} className="text-right font-mono font-normal px-2">{q}</th>)}
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const vals = (f[r.key] as (number | null)[]) || [];
                  return (
                    <tr key={r.key} className="border-t border-border">
                      <td className="py-1.5 pr-2 text-ink">{r.label}</td>
                      {vals.map((v, i) => <td key={i} className="text-right font-mono px-2 text-ink/80">{typeof v === "number" ? (r.fmt ? r.fmt(v) : v) : "—"}</td>)}
                      <td className="pl-1"><Trend vals={vals} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div>
        <div className="text-[10px] uppercase tracking-widest text-dim mb-2">Key Ratios</div>
        <div className="grid grid-cols-3 sm:grid-cols-3 gap-2">
          {ratios.filter((r) => r.value != null && r.value !== "").map((r) => (
            <div key={r.label} className="glass rounded-lg px-3 py-2 text-center">
              <div className="text-[9px] uppercase tracking-wide text-dim mb-0.5">{r.label}</div>
              <div className="font-mono text-sm text-ink">{typeof r.value === "number" ? num(r.value) : r.value}</div>
            </div>
          ))}
        </div>
      </div>

      {shp.length > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-widest text-dim mb-2">Shareholding</div>
          <div className="grid grid-cols-3 gap-2">
            {shp.map((s) => (
              <div key={s.label} className="glass rounded-lg px-3 py-2 text-center">
                <div className="text-[9px] uppercase tracking-wide text-dim mb-0.5">{s.label}</div>
                <div className="font-mono text-sm text-ink">{num(s.value as number, 1)}%{s.trend ? <Trend vals={s.trend} /> : null}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
