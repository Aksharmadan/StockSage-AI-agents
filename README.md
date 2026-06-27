# 🔮 StockSage

**6 AI agents. Every angle. Real answers.**

StockSage is an AI stock-research platform for Indian (NSE/BSE) equities. Type a
ticker and **6 specialized agents** spring to life in parallel — fetching live
prices, scanning news, analyzing fundamentals, reading retail sentiment, tracking
brokerage targets — then a **Verdict Oracle** synthesizes everything into a
structured, plain-English report. You watch every agent think live over SSE.

> Research synthesis, **not** financial advice. StockSage summarizes public data.

---

## The 6 agents

| Agent | Job | Data source |
|-------|-----|-------------|
| 📊 **Price Sentinel** | Live price, RSI, 20/50/200-DMA, support/resistance | yfinance |
| 📡 **News Hawk** | Significant news, last 30 days | Tavily + page reader |
| 📈 **Fundamentals Analyst** | 4-quarter revenue/profit, debt, holdings | Screener.in + yfinance |
| 🧭 **Sentiment Scanner** | Retail mood, fear/greed | Reddit (PRAW) + Tavily |
| 🎯 **Analyst Tracker** | Brokerage targets & consensus | Tavily |
| 🔮 **Verdict Oracle** | Bull/bear case, risk rating, plain-English verdict | pure LLM synthesis |

Agents **degrade gracefully** — any agent whose API key is missing skips with an
honest message; the run still completes. Only the **Groq key is required**.

---

## Tech stack

- **Backend:** FastAPI · LangGraph (parallel orchestration) · Groq (`llama-3.3-70b-versatile`) · yfinance · BeautifulSoup · Tavily · PRAW · Redis (optional) · ChromaDB (optional)
- **Frontend:** Next.js 14 · TypeScript · TailwindCSS · Framer Motion · Three.js (particle background) · Recharts · SSE

---

## Quick start

### 1. Backend

```bash
cd backend
python3.11 -m venv venv && source venv/bin/activate
pip install -r requirements.txt

cp .env.example .env        # then add your keys (at minimum GROQ_API_KEY)
python test_loop.py         # Stage-1 smoke test: proves Groq + yfinance + tool calling

uvicorn main:app --reload --port 8000
```

Backend runs at **http://localhost:8000** (`/health`, `/research/start`,
`/research/stream/{id}`, `/stock/chart/{ticker}`).

### 2. Frontend

```bash
cd frontend
npm install
# .env.local already points NEXT_PUBLIC_API_URL at http://localhost:8000
npm run dev
```

Open **http://localhost:3000** and search any NSE ticker.

---

## API keys (all free)

| Key | Required? | Where |
|-----|-----------|-------|
| `GROQ_API_KEY` | ✅ **Yes** | https://console.groq.com |
| `TAVILY_API_KEY` | News / Analyst / Sentiment | https://app.tavily.com |
| `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET` | Sentiment | https://reddit.com/prefs/apps (type: *script*) |
| `UPSTASH_REDIS_URL` | Optional cache | https://upstash.com |

Without Tavily/Reddit the app still works — those agents just skip. Without
Redis it falls back to an in-process cache.

---

## Notes & gotchas

- **Python 3.11** for the backend venv (heavy ML deps lack reliable 3.14 wheels).
- **Groq free tier = 100k tokens/day.** When exhausted, agents degrade: raw
  price/fundamentals still render and the verdict shows a clear "limit reached"
  message instead of failing silently. Resets daily.
- **`TATAMOTORS` no longer resolves on Yahoo** (2025 demerger) — use `RELIANCE`,
  `INFY`, `TCS`, etc. The data layer auto-falls back `.NS` → `.BO`.
- **Rate limit:** 10 research requests/IP/hour (set `RATE_LIMIT_PER_HOUR` to override).
- **Optional ChromaDB memory:** `pip install chromadb sentence-transformers` and
  past-research memory activates automatically (no-op until installed).

---

## Architecture

```
Browser ──POST /research/start──▶ FastAPI ──▶ LangGraph (background thread)
   │                                              │
   │                          ┌───────────────────┼───────────────────┐
   │                       price  news  fundamentals  sentiment  analyst  (parallel)
   │                          └───────────────────┼───────────────────┘
   │                                              ▼
   └──GET /research/stream/{id}◀──SSE events──── verdict_oracle ──▶ cache + result
```

Agents stream events through a shared `Emitter` → a thread-safe queue →
`EventSourceResponse`, so the browser sees each tool call and finding live.
