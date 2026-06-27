// Client-side technical indicators for chart overlays.
import type { ChartPoint } from "./types";

export function sma(values: number[], period: number): (number | null)[] {
  return values.map((_, i) => {
    if (i < period - 1) return null;
    let s = 0;
    for (let j = i - period + 1; j <= i; j++) s += values[j];
    return s / period;
  });
}

export function ema(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = [];
  values.forEach((v, i) => {
    out.push(i === 0 ? v : v * k + out[i - 1] * (1 - k));
  });
  return out;
}

export function rsi(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = [null];
  let avgG = 0, avgL = 0;
  for (let i = 1; i < values.length; i++) {
    const ch = values[i] - values[i - 1];
    const g = Math.max(ch, 0), l = Math.max(-ch, 0);
    if (i <= period) {
      avgG += g / period; avgL += l / period;
      out.push(i === period ? 100 - 100 / (1 + avgG / (avgL || 1e-9)) : null);
    } else {
      avgG = (avgG * (period - 1) + g) / period;
      avgL = (avgL * (period - 1) + l) / period;
      out.push(100 - 100 / (1 + avgG / (avgL || 1e-9)));
    }
  }
  return out;
}

export function macd(values: number[]): { macd: number[]; signal: number[]; hist: number[] } {
  const e12 = ema(values, 12);
  const e26 = ema(values, 26);
  const line = values.map((_, i) => e12[i] - e26[i]);
  const signal = ema(line, 9);
  const hist = line.map((m, i) => m - signal[i]);
  return { macd: line, signal, hist };
}

export interface EnrichedPoint extends ChartPoint {
  ma20: number | null;
  ma50: number | null;
  ma200: number | null;
  rsi: number | null;
  macd: number;
  signal: number;
  hist: number;
}

export function enrich(points: ChartPoint[]): EnrichedPoint[] {
  const closes = points.map((p) => p.close);
  const m20 = sma(closes, 20), m50 = sma(closes, 50), m200 = sma(closes, 200);
  const r = rsi(closes);
  const m = macd(closes);
  return points.map((p, i) => ({
    ...p, ma20: m20[i], ma50: m50[i], ma200: m200[i], rsi: r[i],
    macd: m.macd[i], signal: m.signal[i], hist: m.hist[i],
  }));
}
