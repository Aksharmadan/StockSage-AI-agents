"""Agent 6 — Verdict Oracle.

Pure LLM synthesis: receives every other agent's output from the shared state and
writes a balanced, retail-friendly verdict. No external tools.
"""

from __future__ import annotations

import json

from pydantic import BaseModel, Field

from config import get_llm
from .runtime import Emitter, EventSink, rate_limit_message, safe_structured

AGENT_NAME = "verdict_oracle"

SYSTEM_PROMPT = (
    "You are Verdict Oracle, a senior portfolio manager and technical analyst with 20 "
    "years in Indian equity markets. You receive research from seven specialist agents "
    "covering: live price data, news, fundamentals, social sentiment, analyst coverage, "
    "chart patterns, and multi-source institutional data. Synthesise all of it into a "
    "clear, balanced verdict. Be honest — never hype. Speak to a retail investor who "
    "wants clarity, not jargon, and cite actual numbers. If the data is thin, lower "
    "your confidence. You are a research synthesiser, not a financial advisor — frame "
    "things as 'what to consider', never as a directive to buy or sell."
)


class KeyCatalyst(BaseModel):
    event: str = Field(description="The upcoming event to watch")
    timing: str = Field(description="Approximate timing, e.g. 'next earnings, ~Jul 2026'")
    impact: str = Field(description="One of: positive, negative, neutral, uncertain")


class Verdict(BaseModel):
    bull_case: list[str] = Field(description="Exactly 3 compelling bull arguments, each citing supporting data", min_length=1)
    bear_case: list[str] = Field(description="Exactly 3 serious bear risks, each citing supporting data", min_length=1)
    risk_rating: int = Field(description="1 (very low risk) to 10 (very high risk)", ge=1, le=10)
    risk_explanation: str = Field(description="One paragraph explaining the risk rating")
    key_catalysts: list[KeyCatalyst] = Field(description="3-4 upcoming events that could move the stock")
    time_horizon: str = Field(description="'short-term (1-3 months)' or 'medium-term (3-12 months)' plus what to consider")
    plain_english_verdict: str = Field(description="4-5 sentences, simple language — what a smart, honest friend would tell you, citing actual numbers")
    confidence_level: str = Field(description="Low, Medium, or High — based on how complete the research was")
    # --- richer synthesis (from the 7-agent research) ---
    technical_verdict: str = Field(description="One paragraph: what the CHART says now — trend, key levels, pattern signals")
    fundamental_verdict: str = Field(description="One paragraph: is the business financially healthy and growing?")
    catalysts_analysis: str = Field(description="For the upcoming catalysts, the most likely outcome and why")
    conviction_score: int = Field(description="1 (avoid) to 10 (strong conviction either way); low conviction = 5", ge=1, le=10)
    time_horizon_2weeks: str = Field(description="Outlook and what to watch over the next 2 weeks")
    time_horizon_3months: str = Field(description="Outlook and what to watch over the next 3 months")


def _compact(state: dict) -> str:
    """Build a token-efficient digest of the five agents' outputs."""
    def trim(obj, drop_keys=("raw_screener", "raw_yfinance")):
        if isinstance(obj, dict):
            return {k: trim(v) for k, v in obj.items() if k not in drop_keys}
        return obj

    pattern = state.get("pattern_data", {}) or {}
    patterns_compact = [
        {"name": p.get("pattern_name"), "type": p.get("type"), "reliability": p.get("reliability_pct")}
        for p in pattern.get("patterns", [])
    ]
    sections = {
        "PRICE_SENTINEL": state.get("price_data", {}),
        "NEWS_HAWK": state.get("news_data", []),
        "FUNDAMENTALS_ANALYST": trim(state.get("fundamentals_data", {})),
        "SENTIMENT_SCANNER": state.get("sentiment_data", {}),
        "ANALYST_TRACKER": state.get("analyst_data", {}),
        "CHART_PATTERNS": {"net_bias": pattern.get("net_bias"), "patterns": patterns_compact,
                            "support_resistance": pattern.get("support_resistance", [])[:4]},
        "DATASOURCE_INTEL": state.get("datasource_data", {}),
    }
    return json.dumps(sections, default=str, indent=2)[:13000]


def run_verdict_agent(state: dict, sink: EventSink | None = None) -> dict:
    ticker = state["ticker"]
    company = state.get("company_name") or ticker
    em = Emitter(AGENT_NAME, sink)
    em.start(f"Synthesising all research into a verdict on {company}…")

    # Confidence hint: how many agents actually returned usable data?
    available = sum(
        1 for key in ("price_data", "news_data", "fundamentals_data", "sentiment_data", "analyst_data")
        if state.get(key) and (state[key] if isinstance(state[key], list) else state[key].get("available", True))
    )
    em.thinking(f"{available}/5 research streams have usable data…")

    err: dict[str, str] = {}

    def _capture(exc: Exception) -> None:
        err["msg"] = rate_limit_message(exc) or f"Synthesis error ({type(exc).__name__})."

    digest = _compact(state)
    human = (
        f"COMPANY: {company} ({ticker})\nDATA QUALITY: {available}/5 agents returned data.\n\n"
        f"FULL RESEARCH FROM THE 5 AGENTS:\n{digest}\n\n"
        "Write the final verdict. Bull and bear cases must cite specifics from the research above."
    )

    verdict = safe_structured(get_llm(temperature=0.4), Verdict, SYSTEM_PROMPT, human, on_error=_capture)

    # If the primary 70B model is rate-limited, retry on the lighter 8B-instant
    # model — it has a separate, cheaper token budget, so the verdict still lands.
    if verdict is None and err.get("msg") and "limit" in err["msg"].lower():
        em.thinking("Primary model busy — synthesising on a lighter model…")
        verdict = safe_structured(
            get_llm(temperature=0.4, model="llama-3.1-8b-instant"),
            Verdict, SYSTEM_PROMPT, human, on_error=_capture,
        )
        if verdict is not None:
            verdict["confidence_level"] = "Low"  # lighter model → flag lower confidence

    if verdict is None:
        reason = err.get("msg") or "The final synthesis step did not complete."
        em.error(f"Verdict unavailable — {reason}")
        verdict = {
            "bull_case": [f"Verdict synthesis unavailable — {reason}"],
            "bear_case": ["The 5 research agents ran; only the final synthesis step was blocked. Retry to generate the full verdict."],
            "risk_rating": 5,
            "risk_explanation": reason,
            "key_catalysts": [],
            "time_horizon": "medium-term (3-12 months)",
            "plain_english_verdict": f"The research data was gathered successfully, but the final AI synthesis couldn't complete: {reason}",
            "confidence_level": "Low",
            "technical_verdict": "Synthesis unavailable — see the Technical Signals and Chart Patterns sections for the raw read.",
            "fundamental_verdict": "Synthesis unavailable — see the Fundamentals data above.",
            "catalysts_analysis": reason,
            "conviction_score": 5,
            "time_horizon_2weeks": "Unavailable.",
            "time_horizon_3months": "Unavailable.",
            "synthesis_failed": True,
        }

    em.complete(f"Verdict ready — risk {verdict.get('risk_rating')}/10, confidence {verdict.get('confidence_level')}")
    return {"verdict": verdict}


if __name__ == "__main__":
    # Demo with a minimal synthetic state.
    from .runtime import print_sink

    demo = {
        "ticker": "RELIANCE",
        "company_name": "Reliance Industries",
        "price_data": {"current_price": 1316.3, "rsi_14": 57, "trend_direction": "sideways",
                       "ma_50": 1348, "week_52_high": 1611.8, "week_52_low": 1253.2},
        "news_data": {"overall_news_sentiment": "mixed", "items": [
            {"headline": "Jio user additions slow", "impact": "negative"},
            {"headline": "New energy capex on track", "impact": "positive"}]},
        "fundamentals_data": {"available": True, "fundamental_score": 7,
                              "revenue_trend": "growing", "debt_situation": "moderate leverage"},
        "sentiment_data": {"overall_sentiment": "mixed", "sentiment_score": 1, "hype_level": "low"},
        "analyst_data": {"consensus_rating": "Buy", "average_target_price": 1550},
    }
    out = run_verdict_agent(demo, sink=print_sink)
    print(json.dumps(out["verdict"], indent=2, ensure_ascii=False))
