"""Market-wide technical screener that powers the Rockets / Falling dashboard.

Batch-downloads OHLCV for the whole universe in one call, computes RSI / MA /
MACD / volume signals per stock, scores each bullish vs. bearish, and buckets
them into rockets / falling / watchlist. Expensive, so results are cached in
Redis for 30 minutes and scans run on a background thread with live progress.
"""

from __future__ import annotations

import threading
import time
from typing import Any

import pandas as pd
import yfinance as yf

from cache.redis_cache import get_cached, set_cached
from data.nifty500_tickers import yf_symbols
from data.stock_metadata import STOCK_METADATA

SIGNALS_KEY = "market:signals"
ROWS_KEY = "market:rows"
PULSE_KEY = "market:pulse"
TTL_SIGNALS = 1800   # 30 min
TTL_PULSE = 60       # 1 min

# Live scan progress (single global scan at a time).
SCAN_STATUS: dict[str, Any] = {"running": False, "progress": 0, "scanned": 0, "total": 0, "last_scan_ts": None}
_scan_lock = threading.Lock()


# ---------------------------------------------------------------------------
# Indicators (vectorised pandas)
# ---------------------------------------------------------------------------

def _rsi(close: pd.Series, period: int = 14) -> pd.Series:
    delta = close.diff()
    gain = delta.clip(lower=0).ewm(alpha=1 / period, adjust=False).mean()
    loss = (-delta.clip(upper=0)).ewm(alpha=1 / period, adjust=False).mean()
    rs = gain / loss.replace(0, 1e-9)
    return 100 - (100 / (1 + rs))


def _macd(close: pd.Series) -> tuple[pd.Series, pd.Series]:
    ema12 = close.ewm(span=12, adjust=False).mean()
    ema26 = close.ewm(span=26, adjust=False).mean()
    macd = ema12 - ema26
    signal = macd.ewm(span=9, adjust=False).mean()
    return macd, signal


def _f(x) -> float | None:
    try:
        v = float(x)
        return round(v, 2) if v == v else None  # NaN check
    except (TypeError, ValueError):
        return None


def _compute(close: pd.Series, volume: pd.Series) -> dict | None:
    close = close.dropna()
    if len(close) < 35:
        return None
    rsi = _rsi(close)
    ma20 = close.rolling(20).mean()
    ma50 = close.rolling(50).mean()
    macd, sig = _macd(close)
    vol20 = volume.rolling(20).mean()

    price = close.iloc[-1]
    rsi_now, rsi_prev = rsi.iloc[-1], rsi.iloc[-3]
    ma20_now = ma20.iloc[-1]
    ma20_prev = ma20.iloc[-6] if len(ma20.dropna()) > 6 else ma20.iloc[-1]
    vol_ratio = (volume.iloc[-1] / vol20.iloc[-1]) if vol20.iloc[-1] else 1.0
    chg5 = (price / close.iloc[-6] - 1) * 100 if len(close) > 6 else 0.0
    chg1 = (price / close.iloc[-2] - 1) * 100 if len(close) > 1 else 0.0
    macd_now, macd_prev, sig_now, sig_prev = macd.iloc[-1], macd.iloc[-2], sig.iloc[-1], sig.iloc[-2]

    return {
        "price": _f(price),
        "rsi": _f(rsi_now),
        "rsi_rising": bool(rsi_now > rsi_prev),
        "ma20": _f(ma20_now),
        "ma20_rising": bool(ma20_now > ma20_prev),
        "ma50": _f(ma50.iloc[-1]),
        "above_ma20": bool(price > ma20_now) if ma20_now == ma20_now else False,
        "vol_ratio": round(float(vol_ratio), 2) if vol_ratio == vol_ratio else 1.0,
        "macd_bull": bool(macd_now > sig_now),
        "macd_cross_up": bool(macd_prev <= sig_prev and macd_now > sig_now),
        "macd_cross_down": bool(macd_prev >= sig_prev and macd_now < sig_now),
        "chg5": round(float(chg5), 2),
        "chg1": round(float(chg1), 2),
        "spark": [_f(c) for c in close.iloc[-5:].tolist()],
    }


def _score(ind: dict) -> tuple[int, int, str]:
    """Return (bull_score, bear_score, dominant_signal_label)."""
    bull = bear = 0
    bull_labels, bear_labels = [], []

    rsi = ind["rsi"] or 50
    if 35 <= rsi <= 55 and ind["rsi_rising"]:
        bull += 1; bull_labels.append("RSI Recovery")
    if ind["above_ma20"]:
        bull += 1
    if ind["ma20_rising"]:
        bull += 1; bull_labels.append("Uptrend")
    if ind["vol_ratio"] > 1.5 and ind["chg1"] > 0:
        bull += 1; bull_labels.append("Volume Surge")
    if ind["macd_bull"]:
        bull += 1
    if ind["macd_cross_up"]:
        bull += 1; bull_labels.append("MACD Cross")
    if ind["chg5"] > 0:
        bull += 1
    if ind["above_ma20"] and ind["chg5"] > 4:
        bull_labels.append("Breakout")

    if 45 <= rsi <= 65 and not ind["rsi_rising"]:
        bear += 1; bear_labels.append("RSI Falling")
    if not ind["above_ma20"]:
        bear += 1; bear_labels.append("Below 20-DMA")
    if not ind["ma20_rising"]:
        bear += 1
    if ind["vol_ratio"] > 1.5 and ind["chg1"] < 0:
        bear += 1; bear_labels.append("Distribution")
    if not ind["macd_bull"]:
        bear += 1
    if ind["macd_cross_down"]:
        bear += 1; bear_labels.append("MACD Bearish")
    if ind["chg5"] < 0:
        bear += 1
    if not ind["above_ma20"] and ind["chg5"] < -4:
        bear_labels.append("Breakdown")

    if bull >= bear:
        label = bull_labels[0] if bull_labels else "Momentum"
    else:
        label = bear_labels[0] if bear_labels else "Weakness"
    return bull, bear, label


# ---------------------------------------------------------------------------
# Scan
# ---------------------------------------------------------------------------

def scan_nifty500() -> dict:
    """Run the full technical scan. Updates SCAN_STATUS as it progresses."""
    symbols = yf_symbols()
    SCAN_STATUS.update({"running": True, "progress": 1, "scanned": 0, "total": len(symbols)})

    try:
        data = yf.download(symbols, period="4mo", group_by="ticker", auto_adjust=True,
                           threads=True, progress=False)
    except Exception:
        data = None
    SCAN_STATUS["progress"] = 55

    rows: list[dict] = []
    for i, sym in enumerate(symbols):
        bare = sym.replace(".NS", "")
        try:
            sub = data[sym] if data is not None and sym in data.columns.get_level_values(0) else None
            if sub is None or sub.empty:
                continue
            ind = _compute(sub["Close"], sub["Volume"])
            if ind is None or ind["price"] is None:
                continue
            bull, bear, label = _score(ind)
            meta = STOCK_METADATA.get(bare, {})
            rows.append({
                "ticker": bare,
                "name": meta.get("name", bare),
                "sector": meta.get("sector", ""),
                "price": ind["price"],
                "change_percent": ind["chg1"],
                "bull_score": bull,
                "bear_score": bear,
                "signal_label": label,
                "rsi": ind["rsi"],
                "vol_ratio": ind["vol_ratio"],
                "spark": ind["spark"],
            })
        except Exception:
            continue
        SCAN_STATUS["scanned"] = i + 1
        SCAN_STATUS["progress"] = 55 + int(44 * (i + 1) / len(symbols))

    rockets = sorted([r for r in rows if r["bull_score"] >= 4 and r["bull_score"] > r["bear_score"]],
                     key=lambda r: (r["bull_score"], r["change_percent"]), reverse=True)[:15]
    falling = sorted([r for r in rows if r["bear_score"] >= 4 and r["bear_score"] > r["bull_score"]],
                     key=lambda r: (r["bear_score"], -r["change_percent"]), reverse=True)[:15]
    rk = {r["ticker"] for r in rockets}
    fl = {r["ticker"] for r in falling}
    watchlist = [r for r in rows if r["ticker"] not in rk and r["ticker"] not in fl
                 and (2 <= r["bull_score"] <= 3 or 2 <= r["bear_score"] <= 3)]
    watchlist = sorted(watchlist, key=lambda r: abs(r["change_percent"]), reverse=True)[:12]

    result = {
        "rockets": rockets,
        "falling": falling,
        "watchlist": watchlist,
        "scanned": len(rows),
        "total": len(symbols),
        "ts": time.time(),
    }
    set_cached(SIGNALS_KEY, result, TTL_SIGNALS)
    set_cached(ROWS_KEY, rows, TTL_SIGNALS)   # full scan for the custom screener
    SCAN_STATUS.update({"running": False, "progress": 100, "last_scan_ts": result["ts"]})
    return result


def run_screen(filters: dict) -> dict:
    """Filter the latest full scan by user criteria (custom Screener)."""
    rows = get_cached(ROWS_KEY)
    if not rows:
        if not SCAN_STATUS["running"]:
            threading.Thread(target=_run_scan_thread, daemon=True).start()
        return {"status": "scanning", "results": [], **SCAN_STATUS}

    def ok(r: dict) -> bool:
        if filters.get("sector") and r.get("sector") != filters["sector"]:
            return False
        for key, field in (("min_rsi", "rsi"), ("max_rsi", "rsi"),
                           ("min_change", "change_percent"), ("max_change", "change_percent"),
                           ("min_vol_ratio", "vol_ratio"), ("min_bull", "bull_score"), ("min_bear", "bear_score")):
            val = filters.get(key)
            if val in (None, ""):
                continue
            rv = r.get(field)
            if rv is None:
                return False
            if key.startswith("min_") and rv < float(val):
                return False
            if key.startswith("max_") and rv > float(val):
                return False
        return True

    matched = [r for r in rows if ok(r)]
    sort = filters.get("sort", "bull_score")
    rev = sort != "rsi"
    matched.sort(key=lambda r: (r.get(sort) if r.get(sort) is not None else -999), reverse=rev)
    return {"status": "ok", "count": len(matched), "results": matched[:60],
            "total_scanned": len(rows), "ts": SCAN_STATUS.get("last_scan_ts")}


def _run_scan_thread() -> None:
    with _scan_lock:
        if SCAN_STATUS["running"]:
            return
        SCAN_STATUS["running"] = True
    try:
        scan_nifty500()
    except Exception:
        SCAN_STATUS.update({"running": False, "progress": 0})


def get_signals(force: bool = False) -> dict:
    """Return cached signals, or kick off a background scan and report status."""
    if not force:
        cached = get_cached(SIGNALS_KEY)
        if cached:
            cached["cached"] = True
            return cached
    if not SCAN_STATUS["running"]:
        threading.Thread(target=_run_scan_thread, daemon=True).start()
    return {"status": "scanning", **SCAN_STATUS}


# ---------------------------------------------------------------------------
# Market pulse (indices)
# ---------------------------------------------------------------------------

_INDICES = [
    ("NIFTY 50", "^NSEI"),
    ("SENSEX", "^BSESN"),
    ("NIFTY BANK", "^NSEBANK"),
    ("NIFTY IT", "^CNXIT"),
    ("NIFTY PHARMA", "^CNXPHARMA"),
    ("NIFTY MIDCAP", "^NSEMDCP50"),
    ("NIFTY AUTO", "^CNXAUTO"),
    ("NIFTY METAL", "^CNXMETAL"),
    ("NIFTY REALTY", "^CNXREALTY"),
    ("NIFTY FMCG", "^CNXFMCG"),
    ("INDIA VIX", "^INDIAVIX"),
]


def market_pulse() -> list[dict]:
    cached = get_cached(PULSE_KEY)
    if cached:
        return cached
    out: list[dict] = []
    try:
        syms = [s for _, s in _INDICES]
        data = yf.download(syms, period="5d", group_by="ticker", auto_adjust=True,
                           threads=True, progress=False)
        for name, sym in _INDICES:
            try:
                close = data[sym]["Close"].dropna()
                if len(close) < 2:
                    continue
                price, prev = float(close.iloc[-1]), float(close.iloc[-2])
                out.append({"name": name, "price": round(price, 2),
                            "change_percent": round((price - prev) / prev * 100, 2)})
            except Exception:
                continue
    except Exception:
        pass
    if out:
        set_cached(PULSE_KEY, out, TTL_PULSE)
    return out


if __name__ == "__main__":
    import json
    print("Scanning…")
    t0 = time.time()
    res = scan_nifty500()
    print(f"done in {round(time.time()-t0,1)}s | scanned {res['scanned']}/{res['total']}")
    print("ROCKETS:", [(r["ticker"], r["bull_score"], r["signal_label"]) for r in res["rockets"][:5]])
    print("FALLING:", [(r["ticker"], r["bear_score"], r["signal_label"]) for r in res["falling"][:5]])
    print("\nPULSE:", json.dumps(market_pulse(), indent=2))
