"""Peer comparison + deep-fundamentals helpers (Screener.in-style)."""

from __future__ import annotations

import yfinance as yf

from cache.redis_cache import get_cached, set_cached
from data.stock_metadata import STOCK_METADATA, _full_universe

PEERS_TTL = 3600


def _num(x):
    try:
        v = float(x)
        return round(v, 2) if v == v else None
    except (TypeError, ValueError):
        return None


def get_peers(ticker: str, limit: int = 9) -> dict:
    """Same-sector peers with comparative metrics. Cached per sector for an hour."""
    base = ticker.upper().replace(".NS", "").replace(".BO", "").strip()
    uni = _full_universe()
    sector = STOCK_METADATA.get(base, {}).get("sector") or uni.get(base, {}).get("sector")
    if not sector:
        return {"sector": None, "peers": []}

    cache_key = f"peers:{sector}"
    rows = get_cached(cache_key)
    if rows is None:
        syms = [t for t, m in STOCK_METADATA.items() if m.get("sector") == sector][:limit]
        rows = []
        for s in syms:
            info = {}
            for suf in (".NS", ".BO"):
                try:
                    info = yf.Ticker(s + suf).info or {}
                    if info.get("regularMarketPrice") or info.get("currentPrice"):
                        break
                except Exception:
                    info = {}
            if not info:
                continue
            rows.append({
                "ticker": s,
                "name": STOCK_METADATA.get(s, {}).get("name", s),
                "price": _num(info.get("currentPrice") or info.get("regularMarketPrice")),
                "change_percent": _num(info.get("regularMarketChangePercent")),
                "pe": _num(info.get("trailingPE")),
                "market_cap": int(info.get("marketCap") or 0) or None,
                "roe_pct": _num((info.get("returnOnEquity") or 0) * 100) if info.get("returnOnEquity") else None,
                "profit_margin_pct": _num((info.get("profitMargins") or 0) * 100) if info.get("profitMargins") else None,
            })
        rows.sort(key=lambda r: r.get("market_cap") or 0, reverse=True)
        set_cached(cache_key, rows, PEERS_TTL)

    out = [{**r, "is_self": r["ticker"] == base} for r in rows]
    # ensure the queried stock is present even if not curated in that sector
    if not any(r["is_self"] for r in out):
        out.insert(0, {"ticker": base, "name": uni.get(base, {}).get("name", base), "is_self": True,
                       "price": None, "change_percent": None, "pe": None, "market_cap": None, "roe_pct": None})
    return {"sector": sector, "peers": out}
