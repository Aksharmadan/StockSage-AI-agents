"""Agent 5 — Analyst Tracker.

Finds institutional research — brokerage target prices, upgrades/downgrades, and
consensus ratings — via Tavily, then structures it.
"""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from config import get_llm
from tools.web_search import is_available as tavily_available
from tools.web_search import search_web
from .runtime import Emitter, EventSink, safe_structured

AGENT_NAME = "analyst_tracker"

SYSTEM_PROMPT = (
    "You are Analyst Tracker, an expert at finding and interpreting institutional "
    "research on stocks. Find what professional analysts and brokerages say about "
    "{company} ({ticker}). Use ONLY the provided search results. Prices are in INR "
    "(₹). If you cannot find a target price, set it to null rather than inventing one."
)


class NotableCall(BaseModel):
    brokerage: str
    rating: str = Field(description="e.g. Buy, Hold, Sell, Accumulate, Reduce")
    target: float | None = Field(description="Target price in ₹, or null if unknown")
    rationale: str = Field(description="Short reason given")


class AnalystReport(BaseModel):
    consensus_rating: str = Field(description="One of: Strong Buy, Buy, Hold, Sell, Strong Sell, Unknown")
    average_target_price: float | None
    highest_target: float | None
    lowest_target: float | None
    notable_calls: list[NotableCall] = Field(description="0-5 specific brokerage calls found")
    analyst_sentiment_summary: str
    one_line_summary: str = Field(description="A single line for the live feed")


def run_analyst_agent(state: dict, sink: EventSink | None = None) -> dict:
    ticker = state["ticker"]
    company = state.get("company_name") or ticker
    em = Emitter(AGENT_NAME, sink)
    em.start(f"Hunting brokerage targets and ratings for {company}…")

    if not tavily_available():
        em.error("Tavily key not set — Analyst Tracker skipped.")
        em.complete("Analyst data unavailable (no Tavily key)")
        return {"analyst_data": {"available": False, "consensus_rating": "Unknown"},
                "errors": [{"agent": AGENT_NAME, "error": "TAVILY_API_KEY missing"}]}

    year = datetime.now().year
    queries = [
        f"{company} share price target {year}",
        f"{company} Motilal Oswal HDFC Securities Kotak ICICI research target",
        f"{company} stock analyst buy sell hold rating brokerage",
    ]
    hits: list[dict] = []
    for q in queries:
        res = search_web(q, max_results=4)
        if res:
            em.finding(f"{len(res)} results for “{q[:40]}…”")
        hits.extend(res)

    if not hits:
        em.complete("No analyst coverage found")
        return {"analyst_data": {"available": True, "consensus_rating": "Unknown", "notable_calls": []}}

    block = "\n\n".join(f"[{h['title']}] {h['content']}\n({h['url']})" for h in hits[:10])
    report = safe_structured(
        get_llm(temperature=0.2),
        AnalystReport,
        SYSTEM_PROMPT.format(company=company, ticker=ticker),
        f"SEARCH RESULTS:\n{block}\n\nExtract brokerage ratings and target prices.",
    )

    if report is None:
        report = {"consensus_rating": "Unknown", "average_target_price": None, "highest_target": None,
                  "lowest_target": None, "notable_calls": [], "analyst_sentiment_summary": "Could not parse coverage",
                  "one_line_summary": "Analyst coverage found but not parsed"}

    report["available"] = True
    tgt = report.get("average_target_price")
    summary = report.get("one_line_summary") or (
        f"Consensus {report.get('consensus_rating')}" + (f", avg target ₹{tgt}" if tgt else "")
    )
    em.complete(summary)
    return {"analyst_data": report}


if __name__ == "__main__":
    import json
    import sys

    from .runtime import print_sink

    company = sys.argv[1] if len(sys.argv) > 1 else "Reliance Industries"
    out = run_analyst_agent({"ticker": "RELIANCE", "company_name": company}, sink=print_sink)
    print(json.dumps(out["analyst_data"], indent=2, ensure_ascii=False))
