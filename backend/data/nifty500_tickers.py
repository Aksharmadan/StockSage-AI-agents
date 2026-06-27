"""The scannable NSE ticker universe.

Derived from :data:`STOCK_METADATA` so there's a single source of truth — add a
stock to ``stock_metadata.py`` and it automatically joins both the screener
universe and the autocomplete. Symbols are bare NSE codes; the ``.NS`` suffix is
added at the yfinance call site (see ``screener.py`` / ``stock_data.py``).
"""

from __future__ import annotations

from .stock_metadata import STOCK_METADATA

NIFTY500_TICKERS: list[str] = list(STOCK_METADATA.keys())


def yf_symbols() -> list[str]:
    """Tickers with the NSE ``.NS`` suffix for yfinance batch download."""
    return [f"{t}.NS" for t in NIFTY500_TICKERS]
