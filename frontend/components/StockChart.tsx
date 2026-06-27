"use client";

import { useMemo, useState } from "react";
import type { ChartPoint } from "@/lib/types";
import { enrich } from "@/lib/indicators";
import { rupee } from "@/lib/format";

interface SR { level: number; type: string; strength: string }
interface Pat { pattern_name: string; type: string; price_level?: number | null }

const RANGES: { label: string; days: number }[] = [
  { label: "1W", days: 5 }, { label: "1M", days: 22 }, { label: "3M", days: 65 },
  { label: "6M", days: 130 }, { label: "1Y", days: 260 },
];

const W = 820, PAD_L = 6, PAD_R = 54;

export default function StockChart({
  data, patterns = [], supportResistance = [],
}: { data: ChartPoint[]; patterns?: Pat[]; supportResistance?: SR[] }) {
  const [range, setRange] = useState(3); // default 6M
  const [chartType, setChartType] = useState<"candles" | "line" | "area" | "heikin" | "bars" | "baseline">("candles");
  const [showMA, setShowMA] = useState({ ma20: true, ma50: true, ma200: false });
  const [showRSI, setShowRSI] = useState(true);
  const [showMACD, setShowMACD] = useState(true);
  const [hover, setHover] = useState<number | null>(null);

  const enriched = useMemo(() => enrich(data || []), [data]);
  const visible = useMemo(() => enriched.slice(-RANGES[range].days), [enriched, range]);

  if (!visible.length) {
    return <div className="h-64 grid place-items-center text-dim/60 text-sm font-mono">Chart data unavailable.</div>;
  }

  // Panel layout (viewBox units)
  const H_PRICE = 270, H_VOL = 64, H_RSI = showRSI ? 70 : 0, H_MACD = showMACD ? 70 : 0, GAP = 10;
  const priceTop = 6, priceBot = priceTop + H_PRICE;
  const volTop = priceBot + GAP, volBot = volTop + H_VOL;
  const rsiTop = volBot + GAP, rsiBot = rsiTop + H_RSI;
  const macdTop = rsiBot + (showRSI ? GAP : 0), macdBot = macdTop + H_MACD;
  const totalH = (showMACD ? macdBot : showRSI ? rsiBot : volBot) + 18;

  const n = visible.length;
  const stepX = (W - PAD_L - PAD_R) / n;
  const cw = Math.max(1.2, stepX * 0.6);
  const xAt = (i: number) => PAD_L + i * stepX + stepX / 2;

  const highs = visible.map((d) => d.high), lows = visible.map((d) => d.low);
  let pMax = Math.max(...highs), pMin = Math.min(...lows);
  const pPad = (pMax - pMin) * 0.06 || 1; pMax += pPad; pMin -= pPad;
  const yP = (v: number) => priceBot - ((v - pMin) / (pMax - pMin)) * (priceBot - priceTop);

  const volMax = Math.max(...visible.map((d) => d.volume || 0)) || 1;
  const yV = (v: number) => volBot - (v / volMax) * (volBot - volTop);

  const maPath = (key: "ma20" | "ma50" | "ma200") => {
    let d = ""; let started = false;
    visible.forEach((p, i) => {
      const v = p[key]; if (v == null) return;
      d += `${started ? "L" : "M"}${xAt(i).toFixed(1)},${yP(v).toFixed(1)} `; started = true;
    });
    return d;
  };

  const macdVals = visible.flatMap((d) => [d.macd, d.signal]);
  const mMax = Math.max(...macdVals, 0.001), mMin = Math.min(...macdVals, -0.001);
  const yM = (v: number) => macdBot - ((v - mMin) / (mMax - mMin)) * (macdBot - macdTop);
  const yR = (v: number) => rsiBot - (v / 100) * (rsiBot - rsiTop);

  const h = hover != null ? visible[hover] : null;
  const rawAnnotations = [
    ...supportResistance.slice(0, 4).map((s) => ({ level: s.level, label: `${s.type === "support" ? "SUP" : "RES"} ${Math.round(s.level)}`, color: s.type === "support" ? "var(--bull)" : "var(--bear)" })),
    ...patterns.filter((p) => p.price_level).slice(0, 3).map((p) => ({ level: p.price_level as number, label: p.pattern_name.slice(0, 14), color: "var(--gold)" })),
  ].filter((a) => a.level >= pMin && a.level <= pMax).sort((a, b) => a.level - b.level);
  // Drop labels that would stack on top of each other (within ~3% of price range).
  const annotations: typeof rawAnnotations = [];
  const minGap = (pMax - pMin) * 0.04;
  for (const a of rawAnnotations) {
    if (!annotations.length || a.level - annotations[annotations.length - 1].level > minGap) annotations.push(a);
  }

  // --- price series rendering per chart type ---
  const closeLine = visible.map((d, i) => `${i ? "L" : "M"}${xAt(i).toFixed(1)},${yP(d.close).toFixed(1)}`).join(" ");
  const haData = (() => {
    if (chartType !== "heikin") return visible;
    const out = visible.map((d) => ({ ...d }));
    let pO = visible[0].open, pC = visible[0].close;
    for (let i = 0; i < out.length; i++) {
      const d = visible[i];
      const close = (d.open + d.high + d.low + d.close) / 4;
      const open = (pO + pC) / 2;
      out[i].close = close; out[i].open = open;
      out[i].high = Math.max(d.high, open, close); out[i].low = Math.min(d.low, open, close);
      pO = open; pC = close;
    }
    return out;
  })();

  function renderSeries() {
    if (chartType === "line")
      return <path d={closeLine} fill="none" stroke="var(--cyan)" strokeWidth={1.6} strokeLinejoin="round" />;
    if (chartType === "area")
      return (
        <>
          <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--cyan)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--cyan)" stopOpacity={0} /></linearGradient></defs>
          <path d={`${closeLine} L${xAt(n - 1).toFixed(1)},${priceBot} L${xAt(0).toFixed(1)},${priceBot} Z`} fill="url(#areaFill)" />
          <path d={closeLine} fill="none" stroke="var(--cyan)" strokeWidth={1.6} strokeLinejoin="round" />
        </>
      );
    if (chartType === "baseline") {
      const yBase = yP(visible[0].close);
      return (
        <>
          <defs>
            <clipPath id="clipAbove"><rect x={0} y={0} width={W} height={yBase} /></clipPath>
            <clipPath id="clipBelow"><rect x={0} y={yBase} width={W} height={totalH - yBase} /></clipPath>
          </defs>
          <line x1={PAD_L} x2={W - PAD_R} y1={yBase} y2={yBase} stroke="var(--text-secondary)" strokeDasharray="3 3" strokeWidth={0.6} />
          <path d={`${closeLine} L${xAt(n - 1).toFixed(1)},${priceBot} L${xAt(0).toFixed(1)},${priceBot} Z`} fill="var(--bull)" fillOpacity={0.14} clipPath="url(#clipAbove)" />
          <path d={`${closeLine} L${xAt(n - 1).toFixed(1)},${priceTop} L${xAt(0).toFixed(1)},${priceTop} Z`} fill="var(--bear)" fillOpacity={0.14} clipPath="url(#clipBelow)" />
          <path d={closeLine} fill="none" stroke="var(--bull)" strokeWidth={1.4} clipPath="url(#clipAbove)" />
          <path d={closeLine} fill="none" stroke="var(--bear)" strokeWidth={1.4} clipPath="url(#clipBelow)" />
        </>
      );
    }
    if (chartType === "bars") {
      return visible.map((d, i) => {
        const up = d.close >= d.open; const color = up ? "var(--bull)" : "var(--bear)"; const x = xAt(i);
        return (
          <g key={i}>
            <line x1={x} x2={x} y1={yP(d.high)} y2={yP(d.low)} stroke={color} strokeWidth={0.9} />
            <line x1={x - cw / 2} x2={x} y1={yP(d.open)} y2={yP(d.open)} stroke={color} strokeWidth={0.9} />
            <line x1={x} x2={x + cw / 2} y1={yP(d.close)} y2={yP(d.close)} stroke={color} strokeWidth={0.9} />
          </g>
        );
      });
    }
    // candles + heikin-ashi
    const src = chartType === "heikin" ? haData : visible;
    return src.map((d, i) => {
      const up = d.close >= d.open; const color = up ? "var(--bull)" : "var(--bear)";
      const bodyTop = yP(Math.max(d.open, d.close)); const bodyBot = yP(Math.min(d.open, d.close)); const x = xAt(i);
      return (
        <g key={i}>
          <line x1={x} x2={x} y1={yP(d.high)} y2={yP(d.low)} stroke={color} strokeWidth={0.8} />
          <rect x={x - cw / 2} y={bodyTop} width={cw} height={Math.max(0.8, bodyBot - bodyTop)}
            fill={up && chartType !== "heikin" ? "transparent" : color} stroke={color} strokeWidth={0.9} />
        </g>
      );
    });
  }

  const Toggle = ({ on, onClick, color, children }: { on: boolean; onClick: () => void; color?: string; children: React.ReactNode }) => (
    <button onClick={onClick}
      className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-colors ${on ? "border-primary/50 text-ink" : "border-border text-dim"}`}
      style={on && color ? { color } : undefined}>{children}</button>
  );

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-1.5 mb-2">
        {([["candles", "Candles"], ["line", "Line"], ["area", "Area"], ["heikin", "Heikin-Ashi"], ["bars", "OHLC"], ["baseline", "Baseline"]] as const).map(([t, lbl]) => (
          <button key={t} onClick={() => setChartType(t)}
            className={`text-[10px] font-mono px-2 py-1 rounded transition-all ${chartType === t ? "bg-primary/20 text-primary border border-primary/50 shadow-glow" : "text-dim border border-border hover:text-ink hover:border-primary/30"}`}>
            {lbl}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex gap-1">
          {RANGES.map((r, i) => (
            <button key={r.label} onClick={() => setRange(i)}
              className={`text-[10px] font-mono px-2 py-0.5 rounded transition-colors ${i === range ? "bg-primary/15 text-primary border border-primary/40" : "text-dim border border-transparent hover:text-ink"}`}>
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <Toggle on={showMA.ma20} onClick={() => setShowMA((s) => ({ ...s, ma20: !s.ma20 }))} color="#f59e0b">20MA</Toggle>
          <Toggle on={showMA.ma50} onClick={() => setShowMA((s) => ({ ...s, ma50: !s.ma50 }))} color="var(--violet)">50MA</Toggle>
          <Toggle on={showMA.ma200} onClick={() => setShowMA((s) => ({ ...s, ma200: !s.ma200 }))} color="var(--text-secondary)">200MA</Toggle>
          <Toggle on={showRSI} onClick={() => setShowRSI((v) => !v)}>RSI</Toggle>
          <Toggle on={showMACD} onClick={() => setShowMACD((v) => !v)}>MACD</Toggle>
        </div>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${W} ${totalH}`} width="100%" style={{ height: "auto" }}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const x = ((e.clientX - r.left) / r.width) * W;
            const idx = Math.round((x - PAD_L - stepX / 2) / stepX);
            setHover(Math.max(0, Math.min(n - 1, idx)));
          }}>
          {/* price gridlines + labels */}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const v = pMin + (pMax - pMin) * f;
            return (
              <g key={f}>
                <line x1={PAD_L} x2={W - PAD_R} y1={yP(v)} y2={yP(v)} stroke="var(--border-dim)" strokeDasharray="2 4" />
                <text x={W - PAD_R + 4} y={yP(v) + 3} fontSize="9" fill="var(--text-secondary)" fontFamily="var(--font-mono)">₹{Math.round(v)}</text>
              </g>
            );
          })}

          {/* annotations */}
          {annotations.map((a, i) => (
            <g key={i}>
              <line x1={PAD_L} x2={W - PAD_R} y1={yP(a.level)} y2={yP(a.level)} stroke={a.color} strokeWidth={0.8} strokeDasharray="5 4" opacity={0.6} />
              <text x={PAD_L + 2} y={yP(a.level) - 2} fontSize="8" fill={a.color} fontFamily="var(--font-mono)">{a.label} {Math.round(a.level)}</text>
            </g>
          ))}

          {/* price series (candles / line / area / heikin / bars / baseline) */}
          {renderSeries()}

          {/* moving averages */}
          {showMA.ma20 && <path d={maPath("ma20")} fill="none" stroke="#f59e0b" strokeWidth={1.1} opacity={0.9} />}
          {showMA.ma50 && <path d={maPath("ma50")} fill="none" stroke="var(--violet)" strokeWidth={1.1} opacity={0.9} />}
          {showMA.ma200 && <path d={maPath("ma200")} fill="none" stroke="var(--text-secondary)" strokeWidth={1.1} opacity={0.7} />}

          {/* volume */}
          <text x={PAD_L + 2} y={volTop - 2} fontSize="8" fill="var(--text-secondary)" fontFamily="var(--font-mono)">VOLUME</text>
          {visible.map((d, i) => {
            const up = d.close >= d.open;
            return <rect key={i} x={xAt(i) - cw / 2} y={yV(d.volume || 0)} width={cw} height={Math.max(0.5, volBot - yV(d.volume || 0))}
              fill={up ? "var(--bull)" : "var(--bear)"} opacity={0.45} />;
          })}

          {/* RSI panel */}
          {showRSI && (
            <g>
              <text x={PAD_L + 2} y={rsiTop + 8} fontSize="8" fill="var(--text-secondary)" fontFamily="var(--font-mono)">RSI 14</text>
              <line x1={PAD_L} x2={W - PAD_R} y1={yR(70)} y2={yR(70)} stroke="var(--bear)" strokeWidth={0.5} strokeDasharray="2 3" opacity={0.5} />
              <line x1={PAD_L} x2={W - PAD_R} y1={yR(30)} y2={yR(30)} stroke="var(--bull)" strokeWidth={0.5} strokeDasharray="2 3" opacity={0.5} />
              <path d={visible.map((p, i) => p.rsi == null ? "" : `${i && visible[i - 1].rsi != null ? "L" : "M"}${xAt(i).toFixed(1)},${yR(p.rsi).toFixed(1)}`).join(" ")}
                fill="none" stroke="var(--cyan)" strokeWidth={1} />
            </g>
          )}

          {/* MACD panel */}
          {showMACD && (
            <g>
              <text x={PAD_L + 2} y={macdTop + 8} fontSize="8" fill="var(--text-secondary)" fontFamily="var(--font-mono)">MACD</text>
              <line x1={PAD_L} x2={W - PAD_R} y1={yM(0)} y2={yM(0)} stroke="var(--border-glow)" strokeWidth={0.5} />
              {visible.map((p, i) => {
                const y0 = yM(0), y1 = yM(p.hist);
                return <rect key={i} x={xAt(i) - cw / 2} y={Math.min(y0, y1)} width={cw} height={Math.max(0.5, Math.abs(y1 - y0))}
                  fill={p.hist >= 0 ? "var(--bull)" : "var(--bear)"} opacity={0.5} />;
              })}
              <path d={visible.map((p, i) => `${i ? "L" : "M"}${xAt(i).toFixed(1)},${yM(p.macd).toFixed(1)}`).join(" ")} fill="none" stroke="var(--cyan)" strokeWidth={1} />
              <path d={visible.map((p, i) => `${i ? "L" : "M"}${xAt(i).toFixed(1)},${yM(p.signal).toFixed(1)}`).join(" ")} fill="none" stroke="#f59e0b" strokeWidth={1} />
            </g>
          )}

          {/* crosshair */}
          {h && hover != null && (
            <line x1={xAt(hover)} x2={xAt(hover)} y1={priceTop} y2={showMACD ? macdBot : showRSI ? rsiBot : volBot}
              stroke="var(--border-hot)" strokeWidth={0.6} strokeDasharray="3 3" />
          )}
        </svg>

        {h && (
          <div className="absolute top-1 left-1 glass-strong rounded px-2 py-1 text-[10px] font-mono pointer-events-none">
            <span className="text-dim">{h.date}</span>{"  "}
            <span className="text-ink">O {rupee(h.open, 0)}</span>{"  "}
            <span className="text-bull">H {rupee(h.high, 0)}</span>{"  "}
            <span className="text-bear">L {rupee(h.low, 0)}</span>{"  "}
            <span className="text-primary">C {rupee(h.close, 0)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
