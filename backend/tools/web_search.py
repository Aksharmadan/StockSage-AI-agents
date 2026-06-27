"""Web search via the Tavily API.

Degrades gracefully: if ``TAVILY_API_KEY`` is missing or the API errors, returns
an empty list so dependent agents can carry on instead of crashing the graph.
"""

from __future__ import annotations

from functools import lru_cache

import config


@lru_cache(maxsize=1)
def _client():
    if not config.TAVILY_API_KEY:
        return None
    from tavily import TavilyClient

    return TavilyClient(api_key=config.TAVILY_API_KEY)


def search_web(query: str, max_results: int = 5, days: int | None = None) -> list[dict]:
    """Search the web. Returns ``[{title, url, content, score}]`` (possibly empty).

    ``days`` optionally restricts results to the last N days (Tavily 'news' topic).
    """
    client = _client()
    if client is None:
        return []

    try:
        kwargs: dict = {
            "query": query,
            "max_results": max_results,
            "search_depth": "basic",
        }
        if days is not None:
            kwargs["topic"] = "news"
            kwargs["days"] = days
        resp = client.search(**kwargs)
    except Exception:
        return []

    out: list[dict] = []
    for r in resp.get("results", []):
        out.append(
            {
                "title": r.get("title", ""),
                "url": r.get("url", ""),
                "content": (r.get("content", "") or "")[:1500],
                "score": round(float(r.get("score", 0) or 0), 3),
            }
        )
    return out


def is_available() -> bool:
    return _client() is not None
