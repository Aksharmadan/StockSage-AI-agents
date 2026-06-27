"""Scrape fundamentals from Screener.in.

Pulls the quarterly results table, top ratios, and shareholding pattern for an
NSE symbol. Screener may rate-limit or change markup, so every extraction is
defensive and the function always returns a dict (with ``available: False`` on
failure) rather than raising.
"""

from __future__ import annotations

import re

import httpx
from bs4 import BeautifulSoup

_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9",
}


def _to_float(text: str) -> float | None:
    if not text:
        return None
    cleaned = re.sub(r"[^0-9.\-]", "", text.replace(",", ""))
    try:
        return float(cleaned)
    except ValueError:
        return None


def _fetch(symbol: str) -> BeautifulSoup | None:
    """Fetch the company page, trying consolidated then standalone."""
    base = symbol.upper().replace(".NS", "").replace(".BO", "").strip()
    for path in (f"{base}/consolidated/", f"{base}/"):
        url = f"https://www.screener.in/company/{path}"
        try:
            with httpx.Client(follow_redirects=True, timeout=15.0, headers=_HEADERS) as c:
                resp = c.get(url)
                if resp.status_code == 200 and "data-table" in resp.text:
                    return BeautifulSoup(resp.text, "lxml")
        except Exception:
            continue
    return None


def _parse_top_ratios(soup: BeautifulSoup) -> dict[str, float | None]:
    out: dict[str, float | None] = {}
    ul = soup.select_one("#top-ratios")
    if not ul:
        return out
    for li in ul.select("li"):
        name_el = li.select_one(".name")
        val_el = li.select_one(".value, .number")
        if not name_el:
            continue
        name = name_el.get_text(strip=True)
        value = _to_float(val_el.get_text() if val_el else li.get_text())
        out[name] = value
    return out


def _parse_section_table(soup: BeautifulSoup, section_id: str) -> tuple[list[str], dict[str, list[float | None]]]:
    """Return (column_headers, {row_label: [values]}) for a Screener section table."""
    section = soup.select_one(f"#{section_id}")
    if not section:
        return [], {}
    table = section.select_one("table.data-table")
    if not table:
        return [], {}

    headers = [th.get_text(strip=True) for th in table.select("thead th")][1:]
    rows: dict[str, list[float | None]] = {}
    for tr in table.select("tbody tr"):
        cells = tr.find_all("td")
        if not cells:
            continue
        label = cells[0].get_text(strip=True).replace("\xa0", " ").rstrip("+").strip()
        values = [_to_float(td.get_text()) for td in cells[1:]]
        if label:
            rows[label] = values
    return headers, rows


def _last_n(values: list[float | None], n: int = 4) -> list[float | None]:
    return values[-n:] if values else []


def _find_row(rows: dict[str, list], *needles: str) -> list[float | None]:
    for label, vals in rows.items():
        low = label.lower()
        if any(nd in low for nd in needles):
            return vals
    return []


def get_screener_data(ticker: str) -> dict:
    """Fundamentals snapshot from Screener.in. Always returns a dict."""
    soup = _fetch(ticker)
    if soup is None:
        return {"available": False, "reason": "Screener page unavailable or blocked."}

    ratios = _parse_top_ratios(soup)
    q_headers, q_rows = _parse_section_table(soup, "quarters")
    _, shp_rows = _parse_section_table(soup, "shareholding")

    revenue_q = _last_n(_find_row(q_rows, "sales", "revenue", "income"))
    net_profit_q = _last_n(_find_row(q_rows, "net profit"))
    eps_q = _last_n(_find_row(q_rows, "eps"))
    opm_q = _last_n(_find_row(q_rows, "opm"))

    promoter_series = _find_row(shp_rows, "promoter")
    fii_series = _find_row(shp_rows, "fii", "foreign")
    dii_series = _find_row(shp_rows, "dii", "domestic")

    def _latest(series: list[float | None]) -> float | None:
        return next((v for v in reversed(series) if v is not None), None)

    return {
        "available": True,
        "quarters": _last_n(q_headers, 4),
        "revenue_last_4q": revenue_q,
        "net_profit_last_4q": net_profit_q,
        "eps_last_4q": eps_q,
        "opm_last_4q": opm_q,
        "promoter_holding_pct": _latest(promoter_series),
        "promoter_holding_trend": promoter_series[-4:] if promoter_series else [],
        "fii_holding_pct": _latest(fii_series),
        "fii_holding_trend": fii_series[-4:] if fii_series else [],
        "dii_holding_pct": _latest(dii_series),
        "stock_pe": ratios.get("Stock P/E"),
        "roe_pct": ratios.get("ROE"),
        "roce_pct": ratios.get("ROCE"),
        "book_value": ratios.get("Book Value"),
        "dividend_yield_pct": ratios.get("Dividend Yield"),
    }


if __name__ == "__main__":
    import json
    import sys

    sym = sys.argv[1] if len(sys.argv) > 1 else "RELIANCE"
    print(json.dumps(get_screener_data(sym), indent=2))
