"use client";

import type { PriceData } from "@/lib/types";
import { rupee, num } from "@/lib/format";

type Sig = "bull" | "bear" | "neutral";
const dot: Record<Sig, string> = { bull: "🟢", bear: "🔴", neutral: "🟡" };
const col: Record<Sig, string> = { bull: "var(--bull)", bear: "var(--bear)", neutral: "var(--gold)" };

interface Row { label: string; value: string; signal: Sig; note: string }

export default function TechnicalSignalsPanel({
  price, datasource,
}: { price: PriceData; datasource?: Record<string, unknown> }) {
  const rows: Row[] = [];
  const p = price.current_price as number | undefined;

  const rsi = price.rsi_14 as number | undefined;
  if (rsi != null)
    rows.push({ label: "RSI (14)", value: num(rsi, 1),
      signal: rsi > 70 ? "bear" : rsi < 35 ? "bull" : "neutral",
      note: rsi > 70 ? "Overbought" : rsi < 30 ? "Oversold" : rsi < 45 ? "Recovering" : "Neutral" });

  for (const [label, key] of [["20-DMA", "ma_20"], ["50-DMA", "ma_50"], ["200-DMA", "ma_200"]] as const) {
    const ma = price[key] as number | undefined;
    if (ma != null && p != null)
      rows.push({ label, value: rupee(ma, 0), signal: p > ma ? "bull" : "bear", note: p > ma ? "Price above" : "Price below" });
  }

  const bb = price.bollinger_bands as { position?: string } | undefined;
  if (bb?.position) {
    const pos = bb.position.toLowerCase();
    rows.push({ label: "Bollinger Bands", value: pos.includes("lower") ? "Lower" : pos.includes("upper") ? "Upper" : "Mid",
      signal: pos.includes("lower") ? "bull" : pos.includes("upper") ? "bear" : "neutral", note: bb.position });
  }

  const adx = price.adx as { value?: number; strength?: string } | undefined;
  if (adx?.value != null)
    rows.push({ label: "ADX (trend)", value: num(adx.value, 1), signal: adx.value > 25 ? "bull" : "neutral", note: adx.strength || "" });

  const ts = price.trend_score as number | undefined;
  if (ts != null)
    rows.push({ label: "Trend Score", value: `${ts > 0 ? "+" : ""}${ts}`, signal: ts > 0 ? "bull" : ts < 0 ? "bear" : "neutral",
      note: ts > 0 ? "Above MAs" : ts < 0 ? "Below MAs" : "Mixed" });

  const mom = price.price_momentum as string | undefined;
  if (mom)
    rows.push({ label: "Momentum", value: mom, signal: mom.includes("Up") ? "bull" : mom.includes("Down") ? "bear" : "neutral", note: "" });

  const nse = (datasource?.nse as { delivery_pct?: number }) || {};
  if (nse.delivery_pct != null)
    rows.push({ label: "Delivery %", value: `${nse.delivery_pct}%`, signal: nse.delivery_pct > 60 ? "bull" : nse.delivery_pct < 40 ? "bear" : "neutral",
      note: nse.delivery_pct > 60 ? "Strong delivery" : "Weak delivery" });

  if (!rows.length) return <div className="text-sm text-dim/60 font-mono">Technical indicators unavailable.</div>;

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="grid grid-cols-[1.2fr_1fr_1.3fr] text-[10px] uppercase tracking-widest text-dim bg-surface/60 px-3 py-2">
        <span>Indicator</span><span className="text-right">Value</span><span className="text-right">Signal</span>
      </div>
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1.2fr_1fr_1.3fr] items-center px-3 py-2 text-xs border-t border-border">
          <span className="text-ink">{r.label}</span>
          <span className="text-right font-mono text-ink">{r.value}</span>
          <span className="text-right font-mono flex items-center justify-end gap-1.5" style={{ color: col[r.signal] }}>
            <span className="text-[9px]">{dot[r.signal]}</span> {r.note}
          </span>
        </div>
      ))}
    </div>
  );
}
