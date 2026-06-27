"""Agent 8 — Multi-Source Data.

Pulls data the other agents don't: NSE official trade info (delivery %, circuit
limits) and computed financial-health scores (Piotroski-style proxy, Altman
Z-Score, P/B, dividend yield, earnings growth) from yfinance fundamentals.

Pure data, no LLM (so it's reliable and cheap). All scrapers rotate user agents,
add small delays, and fail gracefully to ``{}`` / ``None``.
"""

from __future__ import annotations

import random
import time

import httpx
import yfinance as yf

from .runtime import Emitter, EventSink

AGENT_NAME = "datasource_intel"

_UAS = [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36",
]


def _ua() -> str:
    return random.choice(_UAS)


# ---------------------------------------------------------------------------
# NSE official trade info (delivery %, circuit band)
# ---------------------------------------------------------------------------

def fetch_nse(symbol: str) -> dict:
    """Best-effort NSE quote/trade-info. Returns {} if NSE blocks the request."""
    base = symbol.upper().replace(".NS", "").replace(".BO", "").strip()
    headers = {"User-Agent": _ua(), "Accept-Language": "en-US,en;q=0.9",
               "Accept": "application/json, text/plain, */*", "Referer": "https://www.nseindia.com/"}
    try:
        with httpx.Client(timeout=8.0, headers=headers, follow_redirects=True) as c:
            c.get("https://www.nseindia.com")  # prime cookies
            time.sleep(0.5)
            r = c.get(f"https://www.nseindia.com/api/quote-equity?symbol={base}&section=trade_info")
            if r.status_code != 200:
                return {}
            j = r.json()
            sec = j.get("securityWiseDP", {}) or {}
            pi = j.get("priceInfo", {}) or {}
            band = pi.get("pPriceBand", {}) or {}
            return {
                "delivery_pct": sec.get("deliveryToTradedQuantity"),
                "traded_qty": sec.get("quantityTraded"),
                "circuit_upper": band.get("upper") or pi.get("upperCP"),
                "circuit_lower": band.get("lower") or pi.get("lowerCP"),
            }
    except Exception:
        return {}


# ---------------------------------------------------------------------------
# Financial health (yfinance fundamentals)
# ---------------------------------------------------------------------------

def _safe(fn, default=None):
    try:
        return fn()
    except Exception:
        return default


def _resolve(symbol: str):
    base = symbol.upper().replace(".NS", "").replace(".BO", "").strip()
    for suf in (".NS", ".BO"):
        tk = yf.Ticker(base + suf)
        info = _safe(lambda: tk.info, {}) or {}
        if info.get("regularMarketPrice") or info.get("currentPrice"):
            return tk, info
    return yf.Ticker(base + ".NS"), {}


def _piotroski_proxy(info: dict, tk) -> int | None:
    """Simplified Piotroski-style health score (0-9) from available metrics.

    Not a true two-period Piotroski (which needs YoY statement deltas); a robust
    single-period proxy that rewards profitability, low leverage and good margins.
    """
    checks = []
    ni = info.get("netIncomeToCommon")
    checks.append(("net_income_positive", ni is not None and ni > 0))
    roa = info.get("returnOnAssets")
    checks.append(("roa_positive", roa is not None and roa > 0))
    fcf = info.get("freeCashflow")
    checks.append(("fcf_positive", fcf is not None and fcf > 0))
    ocf = info.get("operatingCashflow")
    checks.append(("cfo_gt_ni", ocf is not None and ni is not None and ocf > ni))
    d2e = info.get("debtToEquity")
    checks.append(("low_leverage", d2e is not None and d2e < 100))
    cr = info.get("currentRatio")
    checks.append(("current_ratio_ok", cr is not None and cr > 1))
    gm = info.get("grossMargins")
    checks.append(("gross_margin_ok", gm is not None and gm > 0.2))
    pm = info.get("profitMargins")
    checks.append(("profit_margin_ok", pm is not None and pm > 0.05))
    rg = info.get("revenueGrowth")
    checks.append(("revenue_growing", rg is not None and rg > 0))
    available = [c for _, c in checks if c is not None]
    if len(available) < 4:
        return None
    return sum(1 for _, ok in checks if ok)


def _altman_z(info: dict, tk) -> dict | None:
    """Altman Z-Score (manufacturing model) from balance sheet + income + market cap."""
    bs = _safe(lambda: tk.balance_sheet)
    fin = _safe(lambda: tk.financials)
    if bs is None or bs.empty or fin is None or fin.empty:
        return None

    def row(df, *names):
        for n in names:
            if n in df.index:
                v = df.loc[n].iloc[0]
                if v == v:
                    return float(v)
        return None

    ta = row(bs, "Total Assets")
    tl = row(bs, "Total Liabilities Net Minority Interest", "Total Liab")
    ca = row(bs, "Current Assets", "Total Current Assets")
    cl = row(bs, "Current Liabilities", "Total Current Liabilities")
    re = row(bs, "Retained Earnings")
    ebit = row(fin, "EBIT", "Operating Income")
    sales = row(fin, "Total Revenue")
    mktcap = info.get("marketCap")
    if not all(v not in (None, 0) for v in (ta, tl)):
        return None
    wc = (ca - cl) if (ca is not None and cl is not None) else None
    try:
        a = (wc / ta) if wc is not None else 0
        b = (re / ta) if re is not None else 0
        c = (ebit / ta) if ebit is not None else 0
        d = (mktcap / tl) if mktcap else 0
        e = (sales / ta) if sales is not None else 0
        z = round(1.2 * a + 1.4 * b + 3.3 * c + 0.6 * d + 1.0 * e, 2)
    except Exception:
        return None
    zone = "Safe" if z > 2.99 else "Grey" if z >= 1.81 else "Distress"
    return {"score": z, "zone": zone}


def _r(x, mult=1.0):
    try:
        return round(float(x) * mult, 2)
    except (TypeError, ValueError):
        return None


def run_datasource_agent(state: dict, sink: EventSink | None = None) -> dict:
    ticker = state["ticker"]
    em = Emitter(AGENT_NAME, sink)
    em.start(f"Pulling institutional & official data for {ticker}…")

    em.thinking("Querying NSE trade info (delivery %, circuit band)…")
    nse = fetch_nse(ticker)
    if nse.get("delivery_pct") is not None:
        em.finding(f"NSE delivery {nse['delivery_pct']}% (institutional conviction signal)")

    em.thinking("Computing financial-health scores (Piotroski, Altman Z)…")
    tk, info = _resolve(ticker)
    piotroski = _piotroski_proxy(info, tk)
    altman = _altman_z(info, tk)
    health = {
        "piotroski_fscore": piotroski,
        "altman_z": altman,
        "price_to_book": _r(info.get("priceToBook")),
        # yfinance now returns dividendYield already in percent form (e.g. 0.46 == 0.46%).
        "dividend_yield_pct": _r(info.get("dividendYield")) if info.get("dividendYield") else None,
        "earnings_growth_pct": _r(info.get("earningsGrowth"), 100) if info.get("earningsGrowth") else None,
        "return_on_assets_pct": _r(info.get("returnOnAssets"), 100) if info.get("returnOnAssets") else None,
    }
    if piotroski is not None:
        em.finding(f"Piotroski health {piotroski}/9" + (f", Altman Z {altman['score']} ({altman['zone']})" if altman else ""))

    summary_bits = []
    if piotroski is not None:
        summary_bits.append(f"Piotroski {piotroski}/9")
    if altman:
        summary_bits.append(f"Altman Z {altman['score']} ({altman['zone']})")
    if nse.get("delivery_pct") is not None:
        summary_bits.append(f"delivery {nse['delivery_pct']}%")
    summary = ", ".join(summary_bits) or "Limited official data available"

    em.complete(summary)
    return {"datasource_data": {"available": bool(summary_bits), "nse": nse,
                                "financial_health": health, "summary": summary}}


if __name__ == "__main__":
    import json
    import sys
    from .runtime import print_sink
    tk = sys.argv[1] if len(sys.argv) > 1 else "RELIANCE"
    out = run_datasource_agent({"ticker": tk}, sink=print_sink)
    print(json.dumps(out["datasource_data"], indent=2, default=str))
