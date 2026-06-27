"""ChromaDB-backed memory of past research runs.

Stores a short verdict summary per research run as an embedding so we can surface
"we've looked at this before" context and find semantically similar past work.
Entirely optional: if ChromaDB isn't installed/initialisable, every function is a
safe no-op and the rest of the app is unaffected.
"""

from __future__ import annotations

import os
import time
from functools import lru_cache

from .embeddings import get_embedding_function

_PERSIST_DIR = os.path.join(os.path.dirname(__file__), "..", "chroma_db")
_COLLECTION = "stock_research"


@lru_cache(maxsize=1)
def _collection():
    try:
        import chromadb

        client = chromadb.PersistentClient(path=os.path.abspath(_PERSIST_DIR))
        ef = get_embedding_function()
        return client.get_or_create_collection(name=_COLLECTION, embedding_function=ef)
    except Exception:
        return None


def is_available() -> bool:
    return _collection() is not None


def store_research(ticker: str, verdict_summary: str, timestamp: float | None = None) -> None:
    """Persist a research summary. No-op if memory is unavailable."""
    col = _collection()
    if col is None or not verdict_summary:
        return
    ts = timestamp or time.time()
    try:
        col.add(
            ids=[f"{ticker.upper()}-{int(ts)}"],
            documents=[verdict_summary],
            metadatas=[{"ticker": ticker.upper(), "timestamp": ts}],
        )
    except Exception:
        pass


def find_similar_research(query: str, n_results: int = 3) -> list[dict]:
    """Semantic search across all stored research. Returns [] if unavailable."""
    col = _collection()
    if col is None or not query:
        return []
    try:
        res = col.query(query_texts=[query], n_results=n_results)
        docs = (res.get("documents") or [[]])[0]
        metas = (res.get("metadatas") or [[]])[0]
        dists = (res.get("distances") or [[]])[0]
        return [
            {"summary": d, "ticker": m.get("ticker"), "timestamp": m.get("timestamp"),
             "distance": round(float(dist), 4)}
            for d, m, dist in zip(docs, metas, dists)
        ]
    except Exception:
        return []


def get_ticker_history(ticker: str) -> list[dict]:
    """All past research summaries for one ticker, newest first."""
    col = _collection()
    if col is None:
        return []
    try:
        res = col.get(where={"ticker": ticker.upper()})
        docs = res.get("documents") or []
        metas = res.get("metadatas") or []
        rows = [
            {"summary": d, "timestamp": m.get("timestamp")}
            for d, m in zip(docs, metas)
        ]
        return sorted(rows, key=lambda r: r.get("timestamp") or 0, reverse=True)
    except Exception:
        return []
