"""Stock data tools — live price, technical indicators, and historical OHLCV.

Powered by yfinance. NSE tickers are suffixed with ``.NS`` automatically; if the
NSE symbol returns no data we fall back to the BSE ``.BO`` suffix. No API key
required, so this module is the first thing we verify end-to-end (Stage 1).
"""

from __future__ import annotations

import math
from typing import Any

import yfinance as yf


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _clean(value: Any) -> Any:
    """Convert numpy/pandas scalars to plain floats and drop NaN/inf."""
    if value is None:
        return None
    try:
        f = float(value)
    except (TypeError, ValueError):
        return value
    if math.isnan(f) or math.isinf(f):
        return None
    return round(f, 2)


def _resolve_ticker(ticker: str) -> tuple[yf.Ticker, str, "Any"]:
    """Return (yf.Ticker, resolved_symbol, recent_history_df).

    Tries the NSE (.NS) suffix first, then BSE (.BO). Raises ValueError if
    neither yields any price history.
    """
    base = ticker.upper().replace(".NS", "").replace(".BO", "").strip()
    last_error: Exception | None = None
    for suffix in (".NS", ".BO"):
        symbol = f"{base}{suffix}"
        try:
            tk = yf.Ticker(symbol)
            hist = tk.history(period="1y", auto_adjust=False)
            if hist is not None and not hist.empty:
                return tk, symbol, hist
        except Exception as exc:  # network / parsing issues — try next suffix
            last_error = exc
    raise ValueError(
        f"No price data found for '{ticker}' on NSE (.NS) or BSE (.BO)."
        + (f" Last error: {last_error}" if last_error else "")
    )


def _rsi(closes, period: int = 14) -> float | None:
    """Classic 14-period RSI from a pandas close series."""
    if closes is None or len(closes) < period + 1:
        return None
    delta = closes.diff()
    gain = delta.clip(lower=0).rolling(window=period).mean()
    loss = (-delta.clip(upper=0)).rolling(window=period).mean()
    last_gain = gain.iloc[-1]
    last_loss = loss.iloc[-1]
    if last_loss == 0:
        return 100.0
    rs = last_gain / last_loss
    return _clean(100 - (100 / (1 + rs)))


def _moving_average(closes, window: int) -> float | None:
    if closes is None or len(closes) < window:
        return None
    return _clean(closes.tail(window).mean())


def _support_resistance(hist) -> tuple[float | None, float | None]:
    """Simple pivot-based support/resistance from the last ~60 sessions."""
    recent = hist.tail(60)
    if recent.empty:
        return None, None
    support = _clean(recent["Low"].min())
    resistance = _clean(recent["High"].max())
    return support, resistance


# ---------------------------------------------------------------------------
# Public tools
# ---------------------------------------------------------------------------

def get_live_price(ticker: str) -> dict:
    """Live price snapshot + technical indicators for an NSE/BSE ticker."""
    tk, symbol, hist = _resolve_ticker(ticker)
    closes = hist["Close"]

    try:
        info = tk.info or {}
    except Exception:
        info = {}

    last_close = _clean(closes.iloc[-1])
    prev_close = _clean(closes.iloc[-2]) if len(closes) > 1 else last_close
    current_price = _clean(info.get("currentPrice") or info.get("regularMarketPrice") or last_close)

    change_percent = None
    if current_price is not None and prev_close:
        change_percent = _clean((current_price - prev_close) / prev_close * 100)

    week_52_high = _clean(info.get("fiftyTwoWeekHigh")) or _clean(hist["High"].tail(252).max())
    week_52_low = _clean(info.get("fiftyTwoWeekLow")) or _clean(hist["Low"].tail(252).min())

    support, resistance = _support_resistance(hist)
    ma20 = _moving_average(closes, 20)
    ma50 = _moving_average(closes, 50)
    ma200 = _moving_average(closes, 200)

    return {
        "symbol": symbol,
        "current_price": current_price,
        "previous_close": prev_close,
        "change_percent": change_percent,
        "volume": int(info.get("volume") or info.get("regularMarketVolume") or hist["Volume"].iloc[-1] or 0),
        "day_high": _clean(info.get("dayHigh")) or _clean(hist["High"].iloc[-1]),
        "day_low": _clean(info.get("dayLow")) or _clean(hist["Low"].iloc[-1]),
        "week_52_high": week_52_high,
        "week_52_low": week_52_low,
        "market_cap": int(info.get("marketCap") or 0),
        "pe_ratio": _clean(info.get("trailingPE")),
        "rsi_14": _rsi(closes),
        "ma_20": ma20,
        "ma_50": ma50,
        "ma_200": ma200,
        "support": support,
        "resistance": resistance,
    }


def get_historical_data(ticker: str, period: str = "6mo") -> list[dict]:
    """OHLCV history formatted for charting: list of {date, open, high, low, close, volume}."""
    base = ticker.upper().replace(".NS", "").replace(".BO", "").strip()
    for suffix in (".NS", ".BO"):
        try:
            hist = yf.Ticker(f"{base}{suffix}").history(period=period, auto_adjust=False)
            if hist is not None and not hist.empty:
                return [
                    {
                        "date": idx.strftime("%Y-%m-%d"),
                        "open": _clean(row["Open"]),
                        "high": _clean(row["High"]),
                        "low": _clean(row["Low"]),
                        "close": _clean(row["Close"]),
                        "volume": int(row["Volume"]) if not math.isnan(row["Volume"]) else 0,
                    }
                    for idx, row in hist.iterrows()
                ]
        except Exception:
            continue
    return []


def get_yf_fundamentals(ticker: str) -> dict:
    """Fundamental ratios from yfinance ``.info`` to complement Screener data.

    Returns a dict of best-effort values (any may be ``None``). Never raises.
    """
    base = ticker.upper().replace(".NS", "").replace(".BO", "").strip()
    info: dict = {}
    for suffix in (".NS", ".BO"):
        try:
            info = yf.Ticker(f"{base}{suffix}").info or {}
            if info.get("regularMarketPrice") or info.get("currentPrice"):
                break
        except Exception:
            info = {}
    d2e = info.get("debtToEquity")
    return {
        "debt_to_equity": _clean(d2e / 100 if isinstance(d2e, (int, float)) else d2e),
        "return_on_equity_pct": _clean((info.get("returnOnEquity") or 0) * 100) if info.get("returnOnEquity") else None,
        "profit_margin_pct": _clean((info.get("profitMargins") or 0) * 100) if info.get("profitMargins") else None,
        "revenue_growth_pct": _clean((info.get("revenueGrowth") or 0) * 100) if info.get("revenueGrowth") else None,
        "earnings_growth_pct": _clean((info.get("earningsGrowth") or 0) * 100) if info.get("earningsGrowth") else None,
        "total_cash": int(info.get("totalCash") or 0) or None,
        "total_debt": int(info.get("totalDebt") or 0) or None,
        "free_cashflow": int(info.get("freeCashflow") or 0) or None,
        "held_pct_institutions": _clean((info.get("heldPercentInstitutions") or 0) * 100) if info.get("heldPercentInstitutions") else None,
        "industry": info.get("industry"),
        "sector": info.get("sector"),
    }


if __name__ == "__main__":
    # Quick manual smoke test (no API key required):
    #   python -m tools.stock_data
    import json

    print(json.dumps(get_live_price("TATAMOTORS"), indent=2))
    hist = get_historical_data("TATAMOTORS", "1mo")
    print(f"\nHistorical points: {len(hist)} | first: {hist[0] if hist else 'none'}")
