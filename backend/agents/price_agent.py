"""Agent 1 — Price Sentinel.

Fetches live price + technicals via yfinance tools, then has Groq interpret the
raw numbers into a structured technical read. The data fetch goes through a real
tool-calling loop (proving tool calling end-to-end); the interpretation uses
structured output so the result is always a well-formed dict.
"""

from __future__ import annotations

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.tools import tool
from pydantic import BaseModel, Field

from config import get_llm
from tools.stock_data import get_historical_data, get_live_price
from .runtime import Emitter, EventSink, run_agent_loop, safe_structured

AGENT_NAME = "price_sentinel"

SYSTEM_PROMPT = (
    "You are Price Sentinel, an expert technical analyst specializing in NSE/BSE "
    "stocks. Your job is to fetch and interpret price data, volume patterns, and "
    "technical indicators for {ticker}. Always call get_live_price first. Be "
    "precise, data-driven, and highlight the most significant technical signals."
)


# --- LangChain tool wrappers around the yfinance functions ------------------

@tool
def live_price(ticker: str) -> dict:
    """Get the live price, volume, 52-week range, RSI(14), 20/50/200-day moving
    averages, and support/resistance for an NSE/BSE ticker (no exchange suffix)."""
    return get_live_price(ticker)


@tool
def historical_prices(ticker: str, period: str = "3mo") -> list:
    """Get OHLCV history for a ticker over a period like '1mo', '3mo', '6mo'."""
    return get_historical_data(ticker, period)


_TOOLS = [live_price, historical_prices]
_TOOL_MAP = {"live_price": lambda **k: get_live_price(**k),
             "historical_prices": lambda **k: get_historical_data(**k)}


class PriceAnalysis(BaseModel):
    """Structured technical read produced by the LLM from raw price data."""

    technical_summary: str = Field(description="2-3 sentence plain-English technical read")
    trend_direction: str = Field(description="One of: strong uptrend, uptrend, sideways, downtrend, strong downtrend")
    volume_signal: str = Field(description="What today's volume implies, e.g. 'above-average accumulation'")
    rsi_interpretation: str = Field(description="What the RSI value means (overbought/oversold/neutral) and why")
    moving_average_analysis: str = Field(description="Price vs 20/50/200 MA — golden/death cross, alignment, etc.")
    key_levels: str = Field(description="The support and resistance levels that matter right now")
    one_line_summary: str = Field(description="A single punchy line for the live feed, e.g. 'Holding above 50-DMA, RSI neutral at 58'")


def run_price_agent(state: dict, sink: EventSink | None = None) -> dict:
    """Run Price Sentinel. Returns a partial AgentState update.

    Output keys: ``price_data`` (raw + interpretation), and ``stream_updates``
    (a copy of the final summary event for replay).
    """
    ticker = state["ticker"]
    em = Emitter(AGENT_NAME, sink)
    em.start(f"Pulling live tape for {ticker}…")

    # 1) Fetch the raw snapshot deterministically FIRST — this needs no LLM, so the
    #    price/RSI/MA data is always available even if Groq is down or rate-limited.
    em.tool_call("live_price", {"ticker": ticker})
    raw = get_live_price(ticker)
    em.tool_result("live_price", f"₹{raw.get('current_price')} RSI {raw.get('rsi_14')}")
    if raw.get("current_price") is not None:
        em.finding(f"{ticker} at ₹{raw['current_price']} ({raw.get('change_percent', 0):+}% today)")

    # 2) Optional LLM enrichment: drive a real tool-calling loop for the analyst
    #    narrative, then structure it. Any LLM failure degrades to a deterministic
    #    interpretation rather than losing the whole agent.
    interp: dict
    try:
        llm_tools = get_llm(temperature=0.2).bind_tools(_TOOLS)
        messages = [
            SystemMessage(content=SYSTEM_PROMPT.format(ticker=ticker)),
            HumanMessage(content=(
                f"Fetch and analyse the current technical picture for {ticker}. "
                "Call live_price (and historical_prices if useful), then summarise."
            )),
        ]
        analysis_text, _ = run_agent_loop(llm_tools, _TOOL_MAP, messages, em)
        interp = safe_structured(
            get_llm(temperature=0.1),
            PriceAnalysis,
            "Convert this technical analysis into the structured schema. Use the data faithfully.",
            f"RAW DATA:\n{raw}\n\nANALYST NOTES:\n{analysis_text}",
        ) or _fallback_interp(raw, analysis_text)
    except Exception as exc:
        interp = _fallback_interp(raw, "", str(exc))

    # 4) Deterministic advanced studies (Bollinger / ATR / ADX / trend / momentum).
    adv = _advanced_technicals(ticker)
    if adv.get("adx"):
        em.finding(f"ADX {adv['adx']['value']} — {adv['adx']['strength']}; momentum {adv.get('price_momentum', 'n/a')}")

    price_data = {**raw, **interp, **adv}
    summary = interp.get("one_line_summary") or f"₹{raw.get('current_price')}, RSI {raw.get('rsi_14')}"
    em.complete(summary)

    return {"price_data": price_data}


def _r2(x):
    try:
        v = float(x)
        return round(v, 2) if v == v else None
    except (TypeError, ValueError):
        return None


def _advanced_technicals(ticker: str) -> dict:
    """Bollinger Bands, ATR, ADX, a -3..+3 trend score and a momentum label.

    Computed locally with the ``ta`` library on 6 months of OHLCV. Fully
    deterministic (no LLM) and returns {} on any failure.
    """
    import yfinance as yf
    from ta.trend import ADXIndicator
    from ta.volatility import AverageTrueRange, BollingerBands

    base = ticker.upper().replace(".NS", "").replace(".BO", "").strip()
    df = None
    for suf in (".NS", ".BO"):
        try:
            d = yf.Ticker(base + suf).history(period="6mo", auto_adjust=False)
            if d is not None and not d.empty:
                df = d
                break
        except Exception:
            continue
    if df is None or len(df) < 30:
        return {}

    close, high, low = df["Close"], df["High"], df["Low"]
    price = float(close.iloc[-1])
    out: dict = {}

    try:
        bb = BollingerBands(close, window=20, window_dev=2)
        upper, mid, lower = bb.bollinger_hband().iloc[-1], bb.bollinger_mavg().iloc[-1], bb.bollinger_lband().iloc[-1]
        width = (upper - lower) / mid * 100 if mid else None
        if price > upper:
            position = "above upper band (overextended)"
        elif price < lower:
            position = "below lower band (oversold)"
        elif price > mid:
            position = "upper half"
        else:
            position = "lower half (near support)"
        out["bollinger_bands"] = {"upper": _r2(upper), "middle": _r2(mid), "lower": _r2(lower),
                                  "width": _r2(width), "position": position}
    except Exception:
        pass
    try:
        out["atr"] = _r2(AverageTrueRange(high, low, close, window=14).average_true_range().iloc[-1])
    except Exception:
        pass
    try:
        adx = ADXIndicator(high, low, close, window=14).adx().iloc[-1]
        strength = "Strong Trend" if adx > 25 else "Weak/No Trend" if adx < 20 else "Developing Trend"
        out["adx"] = {"value": _r2(adx), "strength": strength}
    except Exception:
        pass
    try:
        mas = [close.rolling(w).mean().iloc[-1] for w in (20, 50, 200) if len(close) >= w]
        out["trend_score"] = sum(1 if price > m else -1 for m in mas if m == m)
    except Exception:
        pass
    try:
        roc_now = (close.iloc[-1] / close.iloc[-6] - 1) * 100
        roc_prev = (close.iloc[-6] / close.iloc[-11] - 1) * 100
        if roc_now > 0.2:
            out["price_momentum"] = "Accelerating Up" if roc_now > roc_prev else "Decelerating Up"
        elif roc_now < -0.2:
            out["price_momentum"] = "Accelerating Down" if roc_now < roc_prev else "Decelerating Down"
        else:
            out["price_momentum"] = "Flat"
    except Exception:
        pass
    return out


def _fallback_interp(raw: dict, notes: str = "", error: str | None = None) -> dict:
    """Deterministic technical read when the LLM is unavailable."""
    price, ma50, ma200 = raw.get("current_price"), raw.get("ma_50"), raw.get("ma_200")
    rsi = raw.get("rsi_14")
    trend = "sideways"
    if price and ma50 and ma200:
        if price > ma50 > ma200:
            trend = "uptrend"
        elif price < ma50 < ma200:
            trend = "downtrend"
    rsi_note = "neutral"
    if isinstance(rsi, (int, float)):
        rsi_note = "overbought" if rsi >= 70 else "oversold" if rsi <= 30 else "neutral"
    out = {
        "technical_summary": notes or f"{trend.title()} bias; RSI {rsi} ({rsi_note}).",
        "trend_direction": trend,
        "rsi_interpretation": f"RSI {rsi} — {rsi_note}",
        "moving_average_analysis": f"Price ₹{price} vs 50-DMA ₹{ma50}, 200-DMA ₹{ma200}",
        "key_levels": f"Support ₹{raw.get('support')}, Resistance ₹{raw.get('resistance')}",
        "one_line_summary": f"₹{price}, RSI {rsi} ({rsi_note}), {trend}",
    }
    if error:
        out["_llm_error"] = error
    return out


if __name__ == "__main__":
    # Stand-alone run: python -m agents.price_agent [TICKER]
    import json
    import sys

    from .runtime import print_sink

    tk = sys.argv[1] if len(sys.argv) > 1 else "RELIANCE"
    out = run_price_agent({"ticker": tk}, sink=print_sink)
    print("\n=== price_data ===")
    print(json.dumps(out["price_data"], indent=2))
