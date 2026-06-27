"""Reddit search via PRAW (read-only / application-only auth).

Searches a fixed set of Indian-markets subreddits for recent chatter about a
company. Returns ``[]`` if credentials are missing or the API errors, so the
Sentiment agent can fall back to web-based social search.
"""

from __future__ import annotations

from functools import lru_cache

import config

_SUBREDDITS = ["IndiaInvestments", "DalalStreetTalks", "IndianStockMarket", "stocks"]


@lru_cache(maxsize=1)
def _reddit():
    if not (config.REDDIT_CLIENT_ID and config.REDDIT_CLIENT_SECRET):
        return None
    try:
        import praw

        client = praw.Reddit(
            client_id=config.REDDIT_CLIENT_ID,
            client_secret=config.REDDIT_CLIENT_SECRET,
            user_agent=config.REDDIT_USER_AGENT,
            check_for_async=False,
        )
        client.read_only = True
        return client
    except Exception:
        return None


def search_reddit(query: str, limit: int = 10) -> list[dict]:
    """Search the markets subreddits for ``query`` over the last month.

    Returns up to ``limit`` posts as ``{subreddit, title, text, score, url}``,
    highest-scoring first.
    """
    reddit = _reddit()
    if reddit is None:
        return []

    found: list[dict] = []
    per_sub = max(3, limit // 2)
    for sub_name in _SUBREDDITS:
        try:
            sub = reddit.subreddit(sub_name)
            for post in sub.search(query, sort="relevance", time_filter="month", limit=per_sub):
                found.append(
                    {
                        "subreddit": sub_name,
                        "title": post.title,
                        "text": (post.selftext or "")[:800],
                        "score": int(post.score or 0),
                        "num_comments": int(post.num_comments or 0),
                        "url": f"https://reddit.com{post.permalink}",
                    }
                )
        except Exception:
            continue

    found.sort(key=lambda p: p["score"], reverse=True)
    return found[:limit]


def is_available() -> bool:
    return _reddit() is not None


if __name__ == "__main__":
    import json

    print(json.dumps(search_reddit("Reliance Industries"), indent=2))
