"""Deterministic risk engine.

Computes a true, stock-specific 1-10 risk score from real data — NOT the LLM
(whose value was constant when rate-limited). Every factor is transparent and
returned in a breakdown so the UI can show exactly *why* a stock is risky.

Weighted factors:
  Volatility (28%) · Trend/Drawdown (20%) · Momentum extreme (10%)
  Leverage (16%) · Solvency/Altman-Z (12%) · Size & Liquidity (14%)

Missing factors are skipped and the remaining weights renormalised, so a stock
with thin fundamentals still gets a real technical-driven score.
"""

from __future__ import annotations

import statistics


def _clamp(x: float, lo: float = 0, hi: float = 100) -> float:
    return max(lo, min(hi, x))


def _get(d, *path, default=None):
    cur = d
    for p in path:
        if not isinstance(cur, dict):
            return default
        cur = cur.get(p)
    return cur if cur is not None else default


def compute_risk(price_data: dict, chart: list, fundamentals: dict | None = None,
                 datasource: dict | None = None) -> dict:
    price_data = price_data or {}
    fundamentals = fundamentals or {}
    datasource = datasource or {}
    chart = chart or []

    breakdown: list[dict] = []
    weighted = 0.0
    total_w = 0.0

    def add(name: str, sub: float, weight: float, note: str):
        nonlocal weighted, total_w
        sub = _clamp(sub)
        weighted += sub * weight
        total_w += weight
        breakdown.append({"factor": name, "score": round(sub), "weight": weight, "note": note})

    closes = [c.get("close") for c in chart if c.get("close")]
    price = price_data.get("current_price")

    # 1) Volatility — annualised daily-return stdev over ~60 sessions.
    if len(closes) > 25:
        rets = [closes[i] / closes[i - 1] - 1 for i in range(1, len(closes))][-60:]
        vol = statistics.pstdev(rets) * (252 ** 0.5) * 100
        add("Volatility", (vol - 15) / 0.55, 0.28, f"{vol:.0f}% annualized")

    # 2) Trend & drawdown — position in 52W range + below 200-DMA penalty.
    hi, lo, ma200 = price_data.get("week_52_high"), price_data.get("week_52_low"), price_data.get("ma_200")
    if price and hi and lo and hi > lo:
        pos = (price - lo) / (hi - lo)
        sub = (1 - pos) * 70
        below = bool(ma200 and price < ma200)
        if below:
            sub += 25
        add("Trend & Drawdown", sub, 0.20, f"{pos * 100:.0f}% of 52W range" + (", below 200-DMA" if below else ""))

    # 3) Momentum extreme — distance of RSI from neutral (overbought/oversold both risky).
    rsi = price_data.get("rsi_14")
    if rsi is not None:
        extreme = rsi >= 70 or rsi <= 30
        add("Momentum Extreme", abs(rsi - 50) / 50 * (100 if extreme else 55), 0.10, f"RSI {rsi}")

    # 4) Leverage — debt-to-equity.
    d2e = _get(fundamentals, "raw_yfinance", "debt_to_equity") or _get(datasource, "financial_health", "debt_to_equity")
    if isinstance(d2e, (int, float)):
        add("Leverage", d2e / 2.0 * 100 if d2e <= 2 else 100, 0.16, f"D/E {round(d2e, 2)}")

    # 5) Solvency — Altman-Z zone.
    zone = _get(datasource, "financial_health", "altman_z", "zone")
    if zone:
        sub = {"Distress": 95, "Grey": 55, "Safe": 18}.get(zone, 50)
        add("Solvency (Altman-Z)", sub, 0.12, f"{zone} zone")

    # 6) Size & liquidity — bigger + more liquid = lower risk; penny stocks risky
    #    regardless of nominal market cap (e.g. distressed names with huge share counts).
    mcap = price_data.get("market_cap")
    if mcap:
        if mcap > 2e12: sub = 12
        elif mcap > 5e11: sub = 30
        elif mcap > 1e11: sub = 50
        elif mcap > 2e10: sub = 72
        else: sub = 90
        cr = mcap / 1e7
        label = "Mega-cap" if mcap > 2e12 else "Large-cap" if mcap > 5e11 else "Mid-cap" if mcap > 1e11 else "Small-cap"
        note = f"{label} (₹{cr:,.0f} Cr)"
        if price and price < 20:
            sub = max(sub, 90); note = f"penny stock (₹{price}) — elevated risk"
        elif price and price < 50:
            sub = max(sub, 72); note += f", low price ₹{price}"
        add("Size & Liquidity", sub, 0.14, note)

    if total_w == 0:
        return {"score": 5, "label": "Moderate Risk", "explanation": "Insufficient data for a precise risk read.", "breakdown": []}

    risk100 = weighted / total_w
    score = int(_clamp(round(1 + risk100 / 100 * 9), 1, 10))
    label = "Low Risk" if score <= 3 else "Moderate Risk" if score <= 6 else "High Risk"

    top = sorted(breakdown, key=lambda b: b["score"] * b["weight"], reverse=True)[:2]
    drivers = "; ".join(f"{t['factor'].lower()} ({t['note']})" for t in top)
    explanation = f"Risk {score}/10 — {label}. Computed from {len(breakdown)} live factors; biggest drivers: {drivers}."

    return {"score": score, "label": label, "explanation": explanation, "risk100": round(risk100, 1), "breakdown": breakdown}


if __name__ == "__main__":
    import json
    import sys
    from graph import run_research
    from tools.stock_data import get_historical_data
    tk = sys.argv[1] if len(sys.argv) > 1 else "RELIANCE"
    st = run_research(tk, tk, sink=None)
    r = compute_risk(st.get("price_data", {}), get_historical_data(tk, "6mo"),
                     st.get("fundamentals_data", {}), st.get("datasource_data", {}))
    print(json.dumps(r, indent=2))
