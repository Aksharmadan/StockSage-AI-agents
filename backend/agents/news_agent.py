"""Agent 2 — News Hawk.

Runs three targeted Tavily searches, optionally reads the top article pages in
full, and synthesises the last ~30 days of price-relevant news into structured
items with an impact tag each.
"""

from __future__ import annotations

from pydantic import BaseModel, Field

from config import get_llm
from tools.page_reader import read_page
from tools.web_search import is_available as tavily_available
from tools.web_search import search_web
from .runtime import Emitter, EventSink, safe_structured

AGENT_NAME = "news_hawk"

SYSTEM_PROMPT = (
    "You are News Hawk, an expert financial journalist and analyst. Your job is to "
    "find and synthesise all significant recent news about {company} ({ticker}). "
    "Focus on what actually matters to the stock price — corporate announcements, "
    "results, management changes, regulatory and sector news. Ignore generic market "
    "commentary. Only use the provided source material; never invent headlines."
)


class NewsItem(BaseModel):
    headline: str
    summary: str = Field(description="1-2 sentence summary of why this matters to the stock")
    impact: str = Field(description="One of: positive, negative, neutral")
    date: str = Field(description="Best-known date or recency, e.g. '2026-06-20' or 'last week'")
    source_url: str


class NewsReport(BaseModel):
    items: list[NewsItem] = Field(description="3-6 most significant news items, most important first")
    overall_news_sentiment: str = Field(description="One of: positive, negative, neutral, mixed")
    one_line_summary: str = Field(description="A single line for the live feed")


def run_news_agent(state: dict, sink: EventSink | None = None) -> dict:
    ticker = state["ticker"]
    company = state.get("company_name") or ticker
    em = Emitter(AGENT_NAME, sink)
    em.start(f"Scanning the last 30 days of news on {company}…")

    if not tavily_available():
        em.error("Tavily key not set — News Hawk skipped.")
        em.complete("News unavailable (no Tavily key)")
        return {"news_data": [], "errors": [{"agent": AGENT_NAME, "error": "TAVILY_API_KEY missing"}]}

    queries = [
        f"{company} news",
        f"{company} quarterly results announcement",
        f"{company} management regulatory news NSE India",
    ]
    results: list[dict] = []
    for q in queries:
        hits = search_web(q, max_results=4, days=30)
        if hits:
            em.finding(f"Found {len(hits)} results for “{q}”")
        results.extend(hits)

    # Deduplicate by URL, keep highest score.
    seen: dict[str, dict] = {}
    for r in results:
        if r["url"] and (r["url"] not in seen or r["score"] > seen[r["url"]]["score"]):
            seen[r["url"]] = r
    ranked = sorted(seen.values(), key=lambda r: r["score"], reverse=True)

    if not ranked:
        em.complete("No significant recent news found")
        return {"news_data": []}

    # Read the top 2 pages in full to enrich the snippets.
    for r in ranked[:2]:
        body = read_page(r["url"])
        if body:
            r["content"] = (r.get("content", "") + " " + body)[:3500]

    source_block = "\n\n".join(
        f"[{i+1}] {r['title']}\nURL: {r['url']}\n{r['content']}" for i, r in enumerate(ranked[:8])
    )

    em.thinking("Synthesising the news into structured findings…")
    report = safe_structured(
        get_llm(temperature=0.3),
        NewsReport,
        SYSTEM_PROMPT.format(company=company, ticker=ticker),
        f"SOURCE MATERIAL (last 30 days):\n\n{source_block}\n\n"
        "Extract the most significant, price-relevant news items.",
    )

    if report is None:
        report = {
            "items": [
                {"headline": r["title"], "summary": r["content"][:200], "impact": "neutral",
                 "date": "recent", "source_url": r["url"]}
                for r in ranked[:5]
            ],
            "overall_news_sentiment": "mixed",
            "one_line_summary": f"{len(ranked)} recent articles found",
        }

    summary = report.get("one_line_summary") or f"{len(report.get('items', []))} key stories, sentiment {report.get('overall_news_sentiment')}"
    em.complete(summary)
    return {"news_data": report}


if __name__ == "__main__":
    import json
    import sys

    from .runtime import print_sink

    company = sys.argv[1] if len(sys.argv) > 1 else "Reliance Industries"
    out = run_news_agent({"ticker": "RELIANCE", "company_name": company}, sink=print_sink)
    print(json.dumps(out["news_data"], indent=2, ensure_ascii=False))
