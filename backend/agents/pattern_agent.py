"""Agent 7 — Pattern Recognition.

Pure-Python technical pattern detection on 1y of OHLCV (no LLM needed to detect);
Groq is used only to translate the detected patterns into plain-English meaning.
Every detector is defensive and the agent always returns a structured payload.

Detected categories: support/resistance, MA crossovers, RSI patterns, volume
patterns, candlestick patterns, and price (chart) patterns.
"""

from __future__ import annotations

import pandas as pd
import yfinance as yf
from pydantic import BaseModel, Field

from config import get_llm
from .runtime import Emitter, EventSink, safe_structured

AGENT_NAME = "pattern_recognition"


# ---------------------------------------------------------------------------
# Data + indicator helpers
# ---------------------------------------------------------------------------

def _fetch(ticker: str) -> pd.DataFrame:
    base = ticker.upper().replace(".NS", "").replace(".BO", "").strip()
    for suf in (".NS", ".BO"):
        try:
            df = yf.Ticker(base + suf).history(period="1y", auto_adjust=False)
            if df is not None and not df.empty:
                return df
        except Exception:
            continue
    return pd.DataFrame()


def _rsi(close: pd.Series, period: int = 14) -> pd.Series:
    d = close.diff()
    g = d.clip(lower=0).ewm(alpha=1 / period, adjust=False).mean()
    l = (-d.clip(upper=0)).ewm(alpha=1 / period, adjust=False).mean()
    return 100 - (100 / (1 + g / l.replace(0, 1e-9)))


def _r(x) -> float | None:
    try:
        v = float(x)
        return round(v, 2) if v == v else None
    except (TypeError, ValueError):
        return None


def _pivots(series: pd.Series, win: int = 4, kind: str = "min") -> list[tuple[int, float]]:
    """Local extrema: index positions + value, using a +/- win neighbourhood."""
    vals = series.values
    out: list[tuple[int, float]] = []
    for i in range(win, len(vals) - win):
        window = vals[i - win:i + win + 1]
        if kind == "min" and vals[i] == window.min():
            out.append((i, float(vals[i])))
        elif kind == "max" and vals[i] == window.max():
            out.append((i, float(vals[i])))
    return out


# ---------------------------------------------------------------------------
# Detectors  →  each returns list[pattern dict]
# ---------------------------------------------------------------------------

def _support_resistance(df: pd.DataFrame, price: float) -> tuple[list[dict], list[dict]]:
    lows = [v for _, v in _pivots(df["Low"], 4, "min")]
    highs = [v for _, v in _pivots(df["High"], 4, "max")]
    levels = sorted(lows + highs)
    clusters: list[list[float]] = []
    for lv in levels:
        if clusters and abs(lv - clusters[-1][-1]) / clusters[-1][-1] <= 0.01:
            clusters[-1].append(lv)
        else:
            clusters.append([lv])
    sr: list[dict] = []
    for c in clusters:
        touches = len(c)
        if touches < 2:
            continue
        level = round(sum(c) / touches, 2)
        strength = "strong" if touches >= 4 else "moderate" if touches == 3 else "weak"
        sr.append({"level": level, "type": "support" if level < price else "resistance",
                   "touches": touches, "strength": strength})
    # keep the 6 most relevant (closest to price)
    sr = sorted(sr, key=lambda s: abs(s["level"] - price))[:6]
    patterns = []
    nearest_sup = max((s for s in sr if s["type"] == "support"), key=lambda s: s["level"], default=None)
    nearest_res = min((s for s in sr if s["type"] == "resistance"), key=lambda s: s["level"], default=None)
    if nearest_sup and nearest_sup["strength"] in ("moderate", "strong"):
        patterns.append({"pattern_name": f"{nearest_sup['strength'].title()} Support", "type": "bullish",
                         "reliability_pct": 60 + nearest_sup["touches"] * 8, "price_level": nearest_sup["level"],
                         "category": "support_resistance"})
    if nearest_res and nearest_res["strength"] in ("moderate", "strong"):
        patterns.append({"pattern_name": f"{nearest_res['strength'].title()} Resistance", "type": "bearish",
                         "reliability_pct": 60 + nearest_res["touches"] * 8, "price_level": nearest_res["level"],
                         "category": "support_resistance"})
    return patterns, sr


def _ma_crossovers(df: pd.DataFrame) -> list[dict]:
    close = df["Close"]
    ma20, ma50, ma200 = close.rolling(20).mean(), close.rolling(50).mean(), close.rolling(200).mean()
    out: list[dict] = []
    if ma200.notna().sum() > 30:
        diff = (ma50 - ma200).dropna()
        recent = diff.iloc[-30:]
        crossed_up = (recent.iloc[0] < 0 and recent.iloc[-1] > 0)
        crossed_dn = (recent.iloc[0] > 0 and recent.iloc[-1] < 0)
        if crossed_up:
            out.append({"pattern_name": "Golden Cross", "type": "bullish", "reliability_pct": 80,
                        "price_level": _r(ma50.iloc[-1]), "category": "ma_crossover"})
        elif crossed_dn:
            out.append({"pattern_name": "Death Cross", "type": "bearish", "reliability_pct": 80,
                        "price_level": _r(ma50.iloc[-1]), "category": "ma_crossover"})
    if len(close) > 6 and ma20.notna().iloc[-1]:
        p5, m5 = close.iloc[-6], ma20.iloc[-6]
        p0, m0 = close.iloc[-1], ma20.iloc[-1]
        if p5 < m5 and p0 > m0:
            out.append({"pattern_name": "20-DMA Reclaim", "type": "bullish", "reliability_pct": 62,
                        "price_level": _r(m0), "category": "ma_crossover"})
        elif p5 > m5 and p0 < m0:
            out.append({"pattern_name": "20-DMA Breakdown", "type": "bearish", "reliability_pct": 62,
                        "price_level": _r(m0), "category": "ma_crossover"})
    return out


def _rsi_patterns(df: pd.DataFrame) -> list[dict]:
    close = df["Close"]
    rsi = _rsi(close)
    out: list[dict] = []
    last20 = rsi.iloc[-20:]
    if last20.min() < 30 and rsi.iloc[-1] > 35 and rsi.iloc[-1] > rsi.iloc[-3]:
        out.append({"pattern_name": "RSI Oversold Recovery", "type": "bullish", "reliability_pct": 65,
                    "price_level": None, "category": "rsi"})
    if last20.max() > 70 and rsi.iloc[-1] < 65 and rsi.iloc[-1] < rsi.iloc[-3]:
        out.append({"pattern_name": "RSI Overbought Rollover", "type": "bearish", "reliability_pct": 65,
                    "price_level": None, "category": "rsi"})
    # Divergence over last ~40 sessions using two pivots
    p_lows = _pivots(close.iloc[-40:], 3, "min")
    r_lows = _pivots(rsi.iloc[-40:], 3, "min")
    if len(p_lows) >= 2 and len(r_lows) >= 2:
        if p_lows[-1][1] < p_lows[-2][1] and r_lows[-1][1] > r_lows[-2][1]:
            out.append({"pattern_name": "Bullish RSI Divergence", "type": "bullish", "reliability_pct": 70,
                        "price_level": None, "category": "rsi"})
    p_highs = _pivots(close.iloc[-40:], 3, "max")
    r_highs = _pivots(rsi.iloc[-40:], 3, "max")
    if len(p_highs) >= 2 and len(r_highs) >= 2:
        if p_highs[-1][1] > p_highs[-2][1] and r_highs[-1][1] < r_highs[-2][1]:
            out.append({"pattern_name": "Bearish RSI Divergence", "type": "bearish", "reliability_pct": 70,
                        "price_level": None, "category": "rsi"})
    return out


def _volume_patterns(df: pd.DataFrame) -> list[dict]:
    close, vol = df["Close"], df["Volume"]
    avg = vol.rolling(20).mean()
    out: list[dict] = []
    if avg.iloc[-1] and vol.iloc[-1] > 2 * avg.iloc[-1]:
        out.append({"pattern_name": "Volume Surge", "type": "neutral", "reliability_pct": 60,
                    "price_level": None, "category": "volume"})
    up = close.diff() > 0
    highv = vol > avg
    last3_up = bool((up.iloc[-3:] & highv.iloc[-3:]).all())
    last3_dn = bool(((~up.iloc[-3:]) & highv.iloc[-3:]).all())
    if last3_up:
        out.append({"pattern_name": "Accumulation (3 high-vol up days)", "type": "bullish", "reliability_pct": 68,
                    "price_level": None, "category": "volume"})
    if last3_dn:
        out.append({"pattern_name": "Distribution (3 high-vol down days)", "type": "bearish", "reliability_pct": 68,
                    "price_level": None, "category": "volume"})
    if avg.iloc[-1] and (vol.iloc[-3:] < 0.5 * avg.iloc[-1]).all():
        out.append({"pattern_name": "Volume Dry-up (consolidation)", "type": "neutral", "reliability_pct": 55,
                    "price_level": None, "category": "volume"})
    return out


def _candles(df: pd.DataFrame) -> list[dict]:
    out: list[dict] = []
    if len(df) < 3:
        return out
    o, h, l, c = df["Open"], df["High"], df["Low"], df["Close"]
    body = abs(c.iloc[-1] - o.iloc[-1])
    rng = (h.iloc[-1] - l.iloc[-1]) or 1e-9
    upsh = h.iloc[-1] - max(c.iloc[-1], o.iloc[-1])
    losh = min(c.iloc[-1], o.iloc[-1]) - l.iloc[-1]
    downtrend = c.iloc[-1] < c.iloc[-10:].mean()
    uptrend = c.iloc[-1] > c.iloc[-10:].mean()
    if body / rng < 0.1:
        out.append({"pattern_name": "Doji (indecision)", "type": "neutral", "reliability_pct": 50, "price_level": None, "category": "candlestick"})
    if losh > 2 * body and upsh < body and downtrend:
        out.append({"pattern_name": "Hammer", "type": "bullish", "reliability_pct": 62, "price_level": None, "category": "candlestick"})
    if upsh > 2 * body and losh < body and uptrend:
        out.append({"pattern_name": "Inverted Hammer / Shooting Star", "type": "bearish", "reliability_pct": 60, "price_level": None, "category": "candlestick"})
    # Engulfing (last two candles)
    pc, po = c.iloc[-2], o.iloc[-2]
    if pc < po and c.iloc[-1] > o.iloc[-1] and o.iloc[-1] <= pc and c.iloc[-1] >= po:
        out.append({"pattern_name": "Bullish Engulfing", "type": "bullish", "reliability_pct": 68, "price_level": None, "category": "candlestick"})
    if pc > po and c.iloc[-1] < o.iloc[-1] and o.iloc[-1] >= pc and c.iloc[-1] <= po:
        out.append({"pattern_name": "Bearish Engulfing", "type": "bearish", "reliability_pct": 68, "price_level": None, "category": "candlestick"})
    # Morning / Evening star (3 candles)
    b0 = abs(c.iloc[-3] - o.iloc[-3]); b1 = abs(c.iloc[-2] - o.iloc[-2])
    if c.iloc[-3] < o.iloc[-3] and b1 < b0 * 0.5 and c.iloc[-1] > o.iloc[-1] and c.iloc[-1] > (o.iloc[-3] + c.iloc[-3]) / 2:
        out.append({"pattern_name": "Morning Star", "type": "bullish", "reliability_pct": 72, "price_level": None, "category": "candlestick"})
    if c.iloc[-3] > o.iloc[-3] and b1 < b0 * 0.5 and c.iloc[-1] < o.iloc[-1] and c.iloc[-1] < (o.iloc[-3] + c.iloc[-3]) / 2:
        out.append({"pattern_name": "Evening Star", "type": "bearish", "reliability_pct": 72, "price_level": None, "category": "candlestick"})
    return out


def _price_patterns(df: pd.DataFrame) -> list[dict]:
    close = df["Close"]
    out: list[dict] = []
    lows = _pivots(df["Low"], 5, "min")[-3:]
    highs = _pivots(df["High"], 5, "max")[-3:]
    if len(lows) >= 2 and abs(lows[-1][1] - lows[-2][1]) / lows[-2][1] < 0.05:
        out.append({"pattern_name": "Double Bottom", "type": "bullish", "reliability_pct": 72,
                    "price_level": _r((lows[-1][1] + lows[-2][1]) / 2), "category": "price"})
    if len(highs) >= 2 and abs(highs[-1][1] - highs[-2][1]) / highs[-2][1] < 0.05:
        out.append({"pattern_name": "Double Top", "type": "bearish", "reliability_pct": 72,
                    "price_level": _r((highs[-1][1] + highs[-2][1]) / 2), "category": "price"})
    if len(highs) >= 2 and len(lows) >= 2:
        if highs[-1][1] > highs[-2][1] and lows[-1][1] > lows[-2][1]:
            out.append({"pattern_name": "Higher Highs & Higher Lows (Uptrend)", "type": "bullish", "reliability_pct": 65, "price_level": None, "category": "price"})
        if highs[-1][1] < highs[-2][1] and lows[-1][1] < lows[-2][1]:
            out.append({"pattern_name": "Lower Highs & Lower Lows (Downtrend)", "type": "bearish", "reliability_pct": 65, "price_level": None, "category": "price"})
    last10 = close.iloc[-10:]
    if (last10.max() - last10.min()) / last10.mean() < 0.05:
        out.append({"pattern_name": "Tight Consolidation (breakout setup)", "type": "neutral", "reliability_pct": 58,
                    "price_level": _r(last10.mean()), "category": "price"})
    return out


# ---------------------------------------------------------------------------
# LLM explanation
# ---------------------------------------------------------------------------

class _Expl(BaseModel):
    name: str
    explanation: str = Field(description="2 sentences, plain language, near-term implication")


class _Explanations(BaseModel):
    items: list[_Expl]


def _template(p: dict) -> str:
    t = p["type"]
    word = {"bullish": "a potential move higher", "bearish": "downside pressure", "neutral": "indecision / a pending move"}[t]
    return f"{p['pattern_name']} is a {t} signal pointing to {word}. Reliability around {p['reliability_pct']}%."


# ---------------------------------------------------------------------------
# Agent entry point
# ---------------------------------------------------------------------------

def run_pattern_agent(state: dict, sink: EventSink | None = None) -> dict:
    ticker = state["ticker"]
    em = Emitter(AGENT_NAME, sink)
    em.start(f"Scanning chart structure for {ticker}…")

    df = _fetch(ticker)
    if df.empty:
        em.error("No OHLCV data for pattern detection.")
        em.complete("No chart data available")
        return {"pattern_data": {"available": False, "patterns": [], "support_resistance": []}}

    price = float(df["Close"].iloc[-1])
    em.thinking("Running pattern detectors (S/R, MA, RSI, volume, candles, chart)…")
    sr_patterns, sr_levels = _support_resistance(df, price)
    patterns: list[dict] = []
    for det in (lambda: sr_patterns, lambda: _ma_crossovers(df), lambda: _rsi_patterns(df),
                lambda: _volume_patterns(df), lambda: _candles(df), lambda: _price_patterns(df)):
        try:
            patterns.extend(det())
        except Exception:
            continue

    last_date = df.index[-1].strftime("%Y-%m-%d")
    for p in patterns:
        p.setdefault("detected_on_date", last_date)

    if patterns:
        bull = sum(1 for p in patterns if p["type"] == "bullish")
        bear = sum(1 for p in patterns if p["type"] == "bearish")
        em.finding(f"{len(patterns)} patterns: {bull} bullish, {bear} bearish")

    # LLM explanation (8B model to conserve the 70B budget); template fallback.
    explained = {}
    if patterns:
        names = ", ".join(p["pattern_name"] for p in patterns)
        res = safe_structured(
            get_llm(temperature=0.3, model="llama-3.1-8b-instant"),
            _Explanations,
            "You are a technical analyst. Explain each chart pattern in 2 sentences, plain language, "
            "with the near-term implication (bullish/bearish/neutral) and why.",
            f"Stock {ticker} at ₹{round(price,2)}. Patterns detected: {names}.",
        )
        if res:
            explained = {i["name"].lower(): i["explanation"] for i in res.get("items", [])}

    for p in patterns:
        p["ai_explanation"] = explained.get(p["pattern_name"].lower()) or _template(p)
        p["implication"] = p["type"].title()
        p["price_level_relevant"] = p.get("price_level")

    net = sum((1 if p["type"] == "bullish" else -1 if p["type"] == "bearish" else 0) for p in patterns)
    bias = "bullish" if net > 0 else "bearish" if net < 0 else "neutral"
    em.complete(f"{len(patterns)} patterns detected — net {bias}")
    return {"pattern_data": {"available": True, "patterns": patterns,
                             "support_resistance": sr_levels, "net_bias": bias}}


if __name__ == "__main__":
    import json
    import sys
    from .runtime import print_sink
    tk = sys.argv[1] if len(sys.argv) > 1 else "RELIANCE"
    out = run_pattern_agent({"ticker": tk}, sink=print_sink)
    print(json.dumps(out["pattern_data"], indent=2, default=str))
