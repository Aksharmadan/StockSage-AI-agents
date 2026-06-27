"""Portfolio analysis engine.

Takes a list of holdings (ticker, qty, avg_price) and returns per-holding live
P&L plus a deterministic, data-driven action (ADD / HOLD / TRIM / REDUCE /
REVIEW) — computed from real technicals + the risk engine, never the LLM, so the
advice is consistent and explainable. Read-only: this NEVER places orders.
"""

from __future__ import annotations

from tools.stock_data import get_historical_data, get_live_price, get_yf_fundamentals
from data.stock_metadata import _full_universe
from risk_engine import compute_risk

# action -> (label, stance) for the UI
ACTIONS = {
    "ADD": "accumulate", "HOLD": "hold", "TRIM": "book partial",
    "REDUCE": "reduce", "REVIEW": "reassess",
}


def _recommend(pd: dict, risk_score: int, pnl_pct: float) -> tuple[str, str]:
    rsi = pd.get("rsi_14") or 50
    price = pd.get("current_price")
    ma20, ma50, ma200 = pd.get("ma_20"), pd.get("ma_50"), pd.get("ma_200")
    trend = pd.get("trend_score", 0) or 0
    mom = pd.get("price_momentum", "") or ""
    above20 = bool(price and ma20 and price > ma20)
    below50 = bool(price and ma50 and price < ma50)
    below200 = bool(price and ma200 and price < ma200)

    if rsi >= 75 and ("Down" in mom or not above20):
        return "TRIM", f"Overbought (RSI {rsi:.0f}) and momentum fading — consider booking partial profit."
    if pnl_pct > 30 and rsi >= 70:
        return "TRIM", f"Up {pnl_pct:.0f}% and overbought (RSI {rsi:.0f}) — lock in some gains."
    if below50 and below200 and "Down" in mom:
        return "REDUCE", "Below both 50 & 200-DMA with downward momentum — weak structure, consider reducing."
    if risk_score >= 8 and pnl_pct < 0:
        return "REVIEW", f"High risk ({risk_score}/10) and in loss — reassess the thesis before adding."
    if 35 <= rsi <= 58 and above20 and trend >= 1 and "Up" in mom:
        return "ADD", f"Healthy uptrend (above 20-DMA, RSI {rsi:.0f}) — strength worth accumulating."
    return "HOLD", f"Trend intact (RSI {rsi:.0f}); no action needed — let the position run."


def analyze_holding(h: dict) -> dict:
    ticker = str(h.get("ticker", "")).upper().strip()
    qty = float(h.get("qty") or 0)
    avg = float(h.get("avg_price") or 0)
    name = _full_universe().get(ticker, {}).get("name", ticker)
    sector = _full_universe().get(ticker, {}).get("sector", "") or "Other"

    try:
        pd = get_live_price(ticker)
    except Exception:
        return {"ticker": ticker, "name": name, "sector": sector, "qty": qty, "avg_price": avg,
                "error": "price unavailable", "action": "HOLD", "reason": "Live price unavailable.",
                "current_price": None, "invested": round(qty * avg, 2), "current_value": round(qty * avg, 2),
                "pnl": 0, "pnl_pct": 0, "risk_score": 5}

    price = pd.get("current_price") or avg
    invested = qty * avg
    cur_val = qty * price
    pnl = cur_val - invested
    pnl_pct = (pnl / invested * 100) if invested else 0.0

    try:
        chart = get_historical_data(ticker, "6mo")
        risk = compute_risk(pd, chart, {"raw_yfinance": get_yf_fundamentals(ticker)}, {})
        risk_score = risk["score"]
    except Exception:
        risk_score = 5

    action, reason = _recommend(pd, risk_score, pnl_pct)
    return {
        "ticker": ticker, "name": name, "sector": sector, "qty": qty, "avg_price": round(avg, 2),
        "current_price": round(price, 2), "invested": round(invested, 2), "current_value": round(cur_val, 2),
        "pnl": round(pnl, 2), "pnl_pct": round(pnl_pct, 2), "day_change_pct": pd.get("change_percent"),
        "risk_score": risk_score, "rsi": pd.get("rsi_14"), "trend": pd.get("trend_direction"),
        "action": action, "action_stance": ACTIONS.get(action, ""), "reason": reason,
    }


def analyze_portfolio(holdings: list[dict]) -> dict:
    rows = [analyze_holding(h) for h in holdings if h.get("ticker")]
    invested = sum(r["invested"] for r in rows)
    cur_val = sum(r["current_value"] for r in rows)
    pnl = cur_val - invested
    pnl_pct = (pnl / invested * 100) if invested else 0.0

    # weighted risk + sector allocation
    wrisk = sum(r["risk_score"] * r["current_value"] for r in rows) / cur_val if cur_val else 5
    alloc: dict[str, float] = {}
    for r in rows:
        alloc[r["sector"]] = alloc.get(r["sector"], 0) + r["current_value"]
    allocation = sorted(
        [{"sector": s, "value": round(v, 2), "pct": round(v / cur_val * 100, 1) if cur_val else 0} for s, v in alloc.items()],
        key=lambda a: a["value"], reverse=True,
    )
    # diversification flag
    top_weight = allocation[0]["pct"] if allocation else 0
    diversification = "Concentrated" if top_weight > 50 else "Moderate" if top_weight > 30 else "Well diversified"

    counts: dict[str, int] = {}
    for r in rows:
        counts[r["action"]] = counts.get(r["action"], 0) + 1

    return {
        "holdings": sorted(rows, key=lambda r: r["current_value"], reverse=True),
        "summary": {
            "invested": round(invested, 2), "current_value": round(cur_val, 2),
            "pnl": round(pnl, 2), "pnl_pct": round(pnl_pct, 2),
            "weighted_risk": round(wrisk, 1), "holdings_count": len(rows),
            "diversification": diversification, "top_sector_weight": top_weight,
            "allocation": allocation, "action_counts": counts,
        },
    }
