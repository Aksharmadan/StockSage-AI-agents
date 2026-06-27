"""StockSage FastAPI app — REST + Server-Sent Events.

Research runs in the synchronous LangGraph graph on a background thread; agent
events are bridged onto a per-session asyncio.Queue via ``loop.call_soon_threadsafe``
and streamed to the browser over SSE. Results are cached for an hour.
"""

from __future__ import annotations

import asyncio
import os
import threading
import time
import uuid
from collections import defaultdict, deque
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

import config
from cache.redis_cache import (
    TTL_NEWS,
    TTL_RESEARCH,
    chart_key,
    get_cached,
    is_redis,
    research_key,
    set_cached,
)
from graph import run_research
from screener import SCAN_STATUS, get_signals, market_pulse, run_screen
from portfolio import analyze_portfolio
from fundamentals import get_peers
from mutualfunds import get_fund, search_funds
from screener import ROWS_KEY
from cache.redis_cache import get_cached as _cache_get
from data.stock_metadata import search_metadata
from tools.stock_data import get_historical_data
from tools.web_search import is_available as tavily_available
from tools.reddit_tool import is_available as reddit_available

app = FastAPI(title="StockSage API", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[config.FRONTEND_ORIGIN],
    # Accept any localhost port in dev (Next.js may fall back to 3001, 3002, …).
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_DONE = object()  # stream sentinel


# ---------------------------------------------------------------------------
# Session registry
# ---------------------------------------------------------------------------

class Session:
    def __init__(self, session_id: str, ticker: str, company_name: str):
        self.id = session_id
        self.ticker = ticker
        self.company_name = company_name
        self.queue: asyncio.Queue = asyncio.Queue()
        self.status = "pending"
        self.result: dict | None = None


SESSIONS: dict[str, Session] = {}
# ticker -> session_id for runs currently in progress, so duplicate requests
# (e.g. React StrictMode's double-mount in dev) reuse one run instead of racing.
INFLIGHT: dict[str, str] = {}


# ---------------------------------------------------------------------------
# Rate limiting — 10 research requests / IP / hour (in-process)
# ---------------------------------------------------------------------------

_RATE: dict[str, deque] = defaultdict(deque)
_RATE_LIMIT = int(os.getenv("RATE_LIMIT_PER_HOUR", "10"))  # spec default; raise for demos
_RATE_WINDOW = 3600


def _check_rate(ip: str) -> bool:
    now = time.time()
    hits = _RATE[ip]
    while hits and hits[0] < now - _RATE_WINDOW:
        hits.popleft()
    if len(hits) >= _RATE_LIMIT:
        return False
    hits.append(now)
    return True


# ---------------------------------------------------------------------------
# Result assembly
# ---------------------------------------------------------------------------

def _apply_real_risk(verdict: dict, state: dict, chart: list) -> dict:
    """Override the LLM's (unreliable / constant) risk with a deterministic,
    data-driven score, and attach the transparent breakdown."""
    from risk_engine import compute_risk

    risk = compute_risk(state.get("price_data", {}), chart,
                        state.get("fundamentals_data", {}), state.get("datasource_data", {}))
    verdict = dict(verdict)
    verdict["risk_rating"] = risk["score"]
    verdict["risk_explanation"] = risk["explanation"]
    verdict["risk_breakdown"] = risk["breakdown"]
    return verdict


def _build_result(ticker: str, company_name: str, state: dict, cached: bool = False) -> dict:
    chart = get_cached(chart_key(ticker, "6mo"))
    if chart is None:
        chart = get_historical_data(ticker, "6mo")
        if chart:
            set_cached(chart_key(ticker, "6mo"), chart, TTL_NEWS)
    return {
        "ticker": ticker,
        "company_name": company_name,
        "price_data": state.get("price_data", {}),
        "news_data": state.get("news_data", []),
        "fundamentals_data": state.get("fundamentals_data", {}),
        "sentiment_data": state.get("sentiment_data", {}),
        "analyst_data": state.get("analyst_data", {}),
        "pattern_data": state.get("pattern_data", {}),
        "datasource_data": state.get("datasource_data", {}),
        "verdict": _apply_real_risk(state.get("verdict", {}) or {}, state, chart),
        "chart": chart,
        "errors": state.get("errors", []),
        "cached": cached,
    }


def _remember(ticker: str, result: dict) -> None:
    """Persist a one-line verdict summary to ChromaDB memory (no-op if unavailable)."""
    try:
        from memory.chroma_store import store_research

        v = result.get("verdict", {})
        summary = v.get("plain_english_verdict") or ""
        if summary:
            store_research(ticker, f"{result.get('company_name', ticker)}: {summary}")
    except Exception:
        pass


def _run_worker(session: Session, loop: asyncio.AbstractEventLoop) -> None:
    """Background thread: run the graph, stream events, cache + emit the result."""

    def sink(event: dict[str, Any]) -> None:
        loop.call_soon_threadsafe(session.queue.put_nowait, event)

    try:
        state = run_research(session.ticker, session.company_name, sink=sink)
        result = _build_result(session.ticker, session.company_name, state)
        session.result = result
        session.status = "complete"
        set_cached(research_key(session.ticker), result, TTL_RESEARCH)
        _remember(session.ticker, result)
        loop.call_soon_threadsafe(
            session.queue.put_nowait,
            {"event_type": "research_complete", "agent": "system", "data": result},
        )
    except Exception as exc:  # pragma: no cover - safety net
        session.status = "error"
        loop.call_soon_threadsafe(
            session.queue.put_nowait,
            {"event_type": "error", "agent": "system",
             "data": {"message": f"{type(exc).__name__}: {exc}"}},
        )
    finally:
        INFLIGHT.pop(session.ticker, None)
        loop.call_soon_threadsafe(session.queue.put_nowait, _DONE)


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class ResearchRequest(BaseModel):
    ticker: str
    company_name: str | None = None


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "groq": bool(config.GROQ_API_KEY),
        "tavily": tavily_available(),
        "reddit": reddit_available(),
        "redis": is_redis(),
        "model": config.GROQ_MODEL,
    }


@app.post("/research/start")
async def research_start(req: ResearchRequest, request: Request) -> dict:
    ticker = req.ticker.upper().replace(".NS", "").replace(".BO", "").strip()
    if not ticker:
        raise HTTPException(status_code=400, detail="ticker is required")

    ip = request.client.host if request.client else "unknown"
    if not _check_rate(ip):
        raise HTTPException(status_code=429, detail="Rate limit: max 10 research requests per hour.")

    # Dedupe concurrent duplicate requests for the same ticker (atomic: no await
    # between this check and starting the worker below).
    existing_id = INFLIGHT.get(ticker)
    if existing_id and existing_id in SESSIONS and SESSIONS[existing_id].status == "running":
        return {"session_id": existing_id, "cached": False}

    company_name = (req.company_name or ticker).strip()
    session_id = uuid.uuid4().hex
    session = Session(session_id, ticker, company_name)
    SESSIONS[session_id] = session

    # Cache hit → preload the queue with the finished result.
    cached = get_cached(research_key(ticker))
    if cached:
        cached["cached"] = True
        session.result = cached
        session.status = "complete"
        session.queue.put_nowait({"event_type": "research_complete", "agent": "system", "data": cached})
        session.queue.put_nowait(_DONE)
        return {"session_id": session_id, "cached": True}

    loop = asyncio.get_running_loop()
    session.status = "running"
    INFLIGHT[ticker] = session_id
    threading.Thread(target=_run_worker, args=(session, loop), daemon=True).start()
    return {"session_id": session_id, "cached": False}


@app.get("/research/stream/{session_id}")
async def research_stream(session_id: str, request: Request):
    session = SESSIONS.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Unknown session_id")

    import json

    async def event_gen():
        yield {"event": "message", "data": json.dumps(
            {"event_type": "connected", "agent": "system",
             "data": {"ticker": session.ticker, "company_name": session.company_name}})}
        while True:
            if await request.is_disconnected():
                break
            try:
                item = await asyncio.wait_for(session.queue.get(), timeout=30)
            except asyncio.TimeoutError:
                yield {"event": "ping", "data": "{}"}  # keep-alive
                continue
            if item is _DONE:
                yield {"event": "message", "data": json.dumps({"event_type": "done", "agent": "system", "data": {}})}
                break
            yield {"event": "message", "data": json.dumps(item, default=str)}

    return EventSourceResponse(event_gen())


@app.get("/research/result/{ticker}")
def research_result(ticker: str) -> dict:
    result = get_cached(research_key(ticker))
    if not result:
        raise HTTPException(status_code=404, detail="No cached research for this ticker")
    return result


@app.get("/stock/chart/{ticker}")
def stock_chart(ticker: str, period: str = "6mo") -> dict:
    key = chart_key(ticker, period)
    data = get_cached(key)
    if data is None:
        data = get_historical_data(ticker, period)
        if data:
            set_cached(key, data, TTL_NEWS)
    if not data:
        raise HTTPException(status_code=404, detail="No chart data (ticker may be unavailable on Yahoo)")
    return {"ticker": ticker.upper(), "period": period, "points": data}


# ---------------------------------------------------------------------------
# Market dashboard endpoints
# ---------------------------------------------------------------------------

@app.get("/api/search")
def api_search(q: str = "") -> dict:
    """Instant in-memory autocomplete over the stock universe (<5ms)."""
    return {"query": q, "results": search_metadata(q, limit=10)}


@app.get("/api/market-pulse")
def api_market_pulse() -> dict:
    """Live index prices (NIFTY 50, SENSEX, NIFTY BANK/IT/PHARMA)."""
    return {"indices": market_pulse()}


@app.get("/api/market-signals")
def api_market_signals(refresh: bool = False) -> dict:
    """Cached technical signals (rockets/falling/watchlist) or kick off a scan."""
    return get_signals(force=refresh)


@app.get("/api/market-signals/status")
def api_market_signals_status() -> dict:
    return dict(SCAN_STATUS)


class Holding(BaseModel):
    ticker: str
    qty: float = 0
    avg_price: float = 0


class PortfolioRequest(BaseModel):
    holdings: list[Holding]


@app.post("/api/portfolio/analyze")
def api_portfolio_analyze(req: PortfolioRequest) -> dict:
    """Live P&L + per-holding AI action (read-only; never places orders)."""
    holdings = [h.model_dump() for h in req.holdings][:50]
    if not holdings:
        return {"holdings": [], "summary": {}}
    return analyze_portfolio(holdings)


class ScreenRequest(BaseModel):
    sector: str | None = None
    min_rsi: float | None = None
    max_rsi: float | None = None
    min_change: float | None = None
    max_change: float | None = None
    min_vol_ratio: float | None = None
    min_bull: float | None = None
    min_bear: float | None = None
    sort: str = "bull_score"


@app.post("/api/screen")
def api_screen(req: ScreenRequest) -> dict:
    """Custom Screener — filter the latest full market scan by user criteria."""
    return run_screen(req.model_dump())


@app.get("/api/peers/{ticker}")
def api_peers(ticker: str) -> dict:
    """Same-sector peer comparison for a stock."""
    return get_peers(ticker)


@app.get("/api/funds/search")
def api_funds_search(q: str = "") -> dict:
    return {"query": q, "results": search_funds(q)}


@app.get("/api/funds/{code}")
def api_fund(code: str) -> dict:
    return get_fund(code)


@app.get("/api/fno")
def api_fno() -> dict:
    """Derivatives watch: most active stocks (volatility × volume) from the live
    scan — the best F&O candidates. Live option chains (OI/PCR) need NSE access."""
    rows = _cache_get(ROWS_KEY) or []
    ranked = sorted(rows, key=lambda r: (r.get("vol_ratio") or 0) + abs(r.get("change_percent") or 0) / 5,
                    reverse=True)[:25]
    return {
        "note": "Most active F&O candidates by volume + volatility. Live option chains (OI, PCR, strikes) require NSE access — best-effort from a residential IP.",
        "active": ranked,
        "available": bool(rows),
    }


@app.get("/api/broker/providers")
def api_broker_providers() -> dict:
    """Broker-connect architecture (read-only). Real connect needs the user's API
    keys; this advertises support so the UI can render the connect flow."""
    return {
        "note": "Read-only portfolio sync. StockSage never places orders or moves money.",
        "providers": [
            {"id": "zerodha", "name": "Zerodha (Kite Connect)", "status": "needs_api_key", "scope": "read-only holdings"},
            {"id": "upstox", "name": "Upstox API", "status": "needs_api_key", "scope": "read-only holdings"},
            {"id": "angelone", "name": "Angel One (SmartAPI)", "status": "needs_api_key", "scope": "read-only holdings"},
        ],
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
