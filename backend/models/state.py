"""LangGraph shared state schema for StockSage.

All six agents read from and write to a single ``AgentState``. LangGraph merges
concurrent updates from parallel nodes using the reducers declared via
``Annotated[...]`` below, so list-typed fields (``stream_updates``, ``errors``)
are appended to rather than overwritten when multiple agents run at once.
"""

from __future__ import annotations

import operator
from typing import Annotated, Any, TypedDict


class AgentState(TypedDict, total=False):
    # --- Inputs ---
    ticker: str               # NSE/BSE ticker being researched, e.g. "TATAMOTORS"
    company_name: str         # Full company name, e.g. "Tata Motors"

    # --- Per-agent outputs ---
    price_data: dict          # Price Sentinel
    news_data: list           # News Hawk
    fundamentals_data: dict   # Fundamentals Analyst
    sentiment_data: dict      # Sentiment Scanner
    analyst_data: dict        # Analyst Tracker
    pattern_data: dict        # Pattern Recognition
    datasource_data: dict     # Multi-Source Data
    verdict: dict             # Verdict Oracle (final synthesis)

    # --- Cross-cutting (merged across parallel nodes) ---
    stream_updates: Annotated[list[dict[str, Any]], operator.add]
    errors: Annotated[list[dict[str, Any]], operator.add]

    # --- Meta ---
    cache_hit: bool


def new_state(ticker: str, company_name: str = "") -> AgentState:
    """Build a fresh state object with all collections initialised."""
    return AgentState(
        ticker=ticker.upper().strip(),
        company_name=company_name or ticker,
        price_data={},
        news_data=[],
        fundamentals_data={},
        sentiment_data={},
        analyst_data={},
        pattern_data={},
        datasource_data={},
        verdict={},
        stream_updates=[],
        errors=[],
        cache_hit=False,
    )
