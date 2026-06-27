"""Agent 3 — Fundamentals Analyst.

Combines Screener.in (quarterly results, shareholding) with yfinance ratios
(debt/equity, ROE, cash flow) and has Groq produce a CFA-style read of financial
health and growth trajectory. Needs no external API key.
"""

from __future__ import annotations

from pydantic import BaseModel, Field

from config import get_llm
from tools.screener_scraper import get_screener_data
from tools.stock_data import get_yf_fundamentals
from .runtime import Emitter, EventSink, safe_structured

AGENT_NAME = "fundamentals_analyst"

SYSTEM_PROMPT = (
    "You are Fundamentals Analyst, a CFA-level financial analyst. Analyse the "
    "financial health and growth trajectory of {company} ({ticker}) using ONLY the "
    "data provided. Be objective and data-driven; if data is missing, say so rather "
    "than guessing."
)


class FundamentalsReport(BaseModel):
    revenue_trend: str = Field(description="One of: growing, declining, stable, volatile — with a brief reason")
    profit_trend: str = Field(description="Net profit trajectory over the last 4 quarters")
    margin_analysis: str = Field(description="What the operating margins say")
    debt_situation: str = Field(description="Assessment of leverage / debt-to-equity")
    promoter_confidence: str = Field(description="Read on promoter holding changes")
    fii_dii_activity: str = Field(description="What institutional holding trends suggest")
    fundamental_score: int = Field(description="Overall fundamental health 1-10 (10 = excellent)", ge=1, le=10)
    key_strengths: list[str] = Field(description="2-4 concrete strengths")
    key_concerns: list[str] = Field(description="2-4 concrete concerns")
    one_line_summary: str = Field(description="A single line for the live feed")


def run_fundamentals_agent(state: dict, sink: EventSink | None = None) -> dict:
    ticker = state["ticker"]
    company = state.get("company_name") or ticker
    em = Emitter(AGENT_NAME, sink)
    em.start(f"Reading {company}'s last 4 quarters and balance sheet…")

    em.thinking("Scraping Screener.in financials…")
    screener = get_screener_data(ticker)
    em.thinking("Pulling yfinance ratios…")
    yf_data = get_yf_fundamentals(ticker)

    if screener.get("available"):
        rev = screener.get("revenue_last_4q") or []
        if len(rev) >= 2 and rev[0] and rev[-1]:
            growth = (rev[-1] - rev[0]) / rev[0] * 100
            em.finding(f"Revenue {growth:+.0f}% across last {len(rev)} quarters")
    elif not yf_data.get("revenue_growth_pct"):
        em.error("Both Screener and yfinance fundamentals unavailable.")
        em.complete("Fundamentals data unavailable")
        return {"fundamentals_data": {"available": False},
                "errors": [{"agent": AGENT_NAME, "error": "no fundamentals data"}]}

    data_block = f"SCREENER.IN DATA:\n{screener}\n\nYFINANCE RATIOS:\n{yf_data}"
    report = safe_structured(
        get_llm(temperature=0.2),
        FundamentalsReport,
        SYSTEM_PROMPT.format(company=company, ticker=ticker),
        f"{data_block}\n\nProduce the structured fundamental analysis.",
    )

    if report is None:
        report = {
            "revenue_trend": "unknown",
            "fundamental_score": 5,
            "key_strengths": [],
            "key_concerns": ["Structuring failed; see raw data"],
            "one_line_summary": "Fundamentals parsed but not interpreted",
        }

    # Attach raw figures for the frontend (charts / stat pills).
    fundamentals_data = {**report, "raw_screener": screener, "raw_yfinance": yf_data}
    summary = report.get("one_line_summary") or f"Fundamental score {report.get('fundamental_score')}/10"
    em.complete(summary)
    return {"fundamentals_data": fundamentals_data}


if __name__ == "__main__":
    import json
    import sys

    from .runtime import print_sink

    tk = sys.argv[1] if len(sys.argv) > 1 else "RELIANCE"
    out = run_fundamentals_agent({"ticker": tk, "company_name": "Reliance Industries"}, sink=print_sink)
    print(json.dumps({k: v for k, v in out["fundamentals_data"].items()
                      if not k.startswith("raw_")}, indent=2, ensure_ascii=False))
