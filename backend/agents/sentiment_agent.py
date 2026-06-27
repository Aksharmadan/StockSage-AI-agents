"""Agent 4 — Sentiment Scanner.

Reads what retail investors are actually saying — Reddit (PRAW) plus a Tavily
social search (StockTwits / forums) — and gauges fear vs. greed. Degrades to
whichever source is available.
"""

from __future__ import annotations

from pydantic import BaseModel, Field

from config import get_llm
from tools.reddit_tool import is_available as reddit_available
from tools.reddit_tool import search_reddit
from tools.web_search import is_available as tavily_available
from tools.web_search import search_web
from .runtime import Emitter, EventSink, safe_structured

AGENT_NAME = "sentiment_scanner"

SYSTEM_PROMPT = (
    "You are Sentiment Scanner, an expert at reading retail investor psychology and "
    "market sentiment. Gauge what real investors think and feel about {company} "
    "({ticker}) right now, based ONLY on the chatter provided. Distinguish genuine "
    "signal from hype; note when sample size is small."
)


class SentimentReport(BaseModel):
    overall_sentiment: str = Field(description="One of: bullish, bearish, mixed, neutral")
    sentiment_score: int = Field(description="-10 (max fear) to +10 (max greed)", ge=-10, le=10)
    top_bull_arguments: list[str] = Field(description="0-3 bullish themes retail is voicing")
    top_bear_arguments: list[str] = Field(description="0-3 bearish themes retail is voicing")
    notable_mentions: list[str] = Field(description="0-3 specific notable posts/claims")
    hype_level: str = Field(description="One of: low, medium, high")
    one_line_summary: str = Field(description="A single line for the live feed")


def run_sentiment_agent(state: dict, sink: EventSink | None = None) -> dict:
    ticker = state["ticker"]
    company = state.get("company_name") or ticker
    em = Emitter(AGENT_NAME, sink)
    em.start(f"Reading the retail mood on {company}…")

    chatter: list[str] = []
    reddit_count = 0

    if reddit_available():
        em.thinking("Searching r/IndiaInvestments, r/DalalStreetTalks…")
        posts = search_reddit(company)
        reddit_count = len(posts)
        if posts:
            em.finding(f"{reddit_count} relevant Reddit posts")
        for p in posts:
            chatter.append(f"[r/{p['subreddit']} ▲{p['score']}] {p['title']} — {p['text'][:300]}")

    if tavily_available():
        em.thinking("Scanning StockTwits / forums via web search…")
        social = search_web(f"{company} stock StockTwits Moneycontrol forum sentiment", max_results=5)
        for s in social:
            chatter.append(f"[{s['title']}] {s['content'][:300]}")

    if not chatter:
        em.error("No social sources available (need Reddit and/or Tavily key).")
        em.complete("Sentiment unavailable")
        return {"sentiment_data": {"available": False, "overall_sentiment": "neutral", "sentiment_score": 0},
                "errors": [{"agent": AGENT_NAME, "error": "no social sources configured"}]}

    chatter_block = "\n".join(chatter[:25])
    report = safe_structured(
        get_llm(temperature=0.3),
        SentimentReport,
        SYSTEM_PROMPT.format(company=company, ticker=ticker),
        f"RETAIL CHATTER:\n{chatter_block}\n\nAssess the sentiment.",
    )

    if report is None:
        report = {"overall_sentiment": "mixed", "sentiment_score": 0, "top_bull_arguments": [],
                  "top_bear_arguments": [], "notable_mentions": [], "hype_level": "low",
                  "one_line_summary": "Sentiment gathered but not scored"}

    report["reddit_mentions"] = reddit_count
    report["available"] = True
    summary = report.get("one_line_summary") or f"Retail {report.get('overall_sentiment')} ({report.get('sentiment_score'):+})"
    em.complete(summary)
    return {"sentiment_data": report}


if __name__ == "__main__":
    import json
    import sys

    from .runtime import print_sink

    company = sys.argv[1] if len(sys.argv) > 1 else "Reliance Industries"
    out = run_sentiment_agent({"ticker": "RELIANCE", "company_name": company}, sink=print_sink)
    print(json.dumps(out["sentiment_data"], indent=2, ensure_ascii=False))
