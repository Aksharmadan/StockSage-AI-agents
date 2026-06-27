"""Mutual fund explorer — live NAVs & returns via the free mfapi.in.

The full scheme list (~37k) is cached for a day and searched in-memory; per-fund
NAV history is fetched on demand and turned into 1y/3y/5y CAGR. No API key.
"""

from __future__ import annotations

from datetime import datetime

import httpx

from cache.redis_cache import get_cached, set_cached

TTL_FUND = 1800

# The full scheme list (~37k, ~2MB) exceeds typical Redis value limits, so it's
# cached in-process for the life of the worker (it changes rarely).
_SCHEMES: list[dict] = []


def _schemes() -> list[dict]:
    global _SCHEMES
    if _SCHEMES:
        return _SCHEMES
    try:
        r = httpx.get("https://api.mfapi.in/mf", timeout=25)
        _SCHEMES = r.json() if r.status_code == 200 else []
    except Exception:
        _SCHEMES = []
    return _SCHEMES


def search_funds(query: str, limit: int = 15) -> list[dict]:
    q = (query or "").strip().lower()
    if len(q) < 2:
        return []
    words = q.split()
    out = []
    for s in _schemes():
        name = s.get("schemeName", "")
        low = name.lower()
        if all(w in low for w in words):  # all query words present (any order)
            out.append({"code": s.get("schemeCode"), "name": name})
            if len(out) >= limit:
                break
    return out


def _cagr(latest: float, past: float, years: float) -> float | None:
    if not past or past <= 0 or not latest:
        return None
    try:
        return round(((latest / past) ** (1 / years) - 1) * 100, 2)
    except Exception:
        return None


def get_fund(code: str) -> dict:
    cache_key = f"mf:{code}"
    cached = get_cached(cache_key)
    if cached:
        return cached
    try:
        r = httpx.get(f"https://api.mfapi.in/mf/{code}", timeout=15)
        j = r.json()
    except Exception:
        return {"available": False}
    data = j.get("data") or []
    meta = j.get("meta") or {}
    if not data:
        return {"available": False}

    # data is newest-first list of {date: "dd-mm-yyyy", nav: "x"}
    def parse(d):
        return datetime.strptime(d["date"], "%d-%m-%Y"), float(d["nav"])

    points = []
    for d in data:
        try:
            dt, nav = parse(d)
            points.append((dt, nav))
        except Exception:
            continue
    if not points:
        return {"available": False}

    latest_dt, latest_nav = points[0]

    def nav_years_ago(yrs: float) -> float | None:
        target = latest_dt.replace(year=latest_dt.year - int(yrs)) if yrs >= 1 else latest_dt
        best = min(points, key=lambda p: abs((p[0] - target).days))
        return best[1] if abs((best[0] - target).days) < 40 else None

    returns = {
        "1y": _cagr(latest_nav, nav_years_ago(1), 1) if nav_years_ago(1) else None,
        "3y": _cagr(latest_nav, nav_years_ago(3), 3) if nav_years_ago(3) else None,
        "5y": _cagr(latest_nav, nav_years_ago(5), 5) if nav_years_ago(5) else None,
    }

    # downsample chart to ~120 points (newest last for charting)
    chrono = list(reversed(points))
    step = max(1, len(chrono) // 120)
    chart = [{"date": dt.strftime("%Y-%m-%d"), "nav": round(nav, 2)} for dt, nav in chrono[::step]]

    result = {
        "available": True,
        "code": code,
        "name": meta.get("scheme_name", ""),
        "category": meta.get("scheme_category", ""),
        "fund_house": meta.get("fund_house", ""),
        "latest_nav": round(latest_nav, 2),
        "latest_date": latest_dt.strftime("%Y-%m-%d"),
        "returns": returns,
        "chart": chart,
    }
    set_cached(cache_key, result, TTL_FUND)
    return result
