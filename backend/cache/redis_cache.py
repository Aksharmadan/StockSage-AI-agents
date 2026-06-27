"""Caching layer.

Uses Upstash Redis when ``UPSTASH_REDIS_URL`` is a ``redis(s)://`` connection
string; otherwise falls back to a process-local TTL dict so the rest of the app
behaves identically (just without cross-process persistence). All values are
JSON-encoded. Every operation is best-effort and never raises.
"""

from __future__ import annotations

import json
import time
from typing import Any

import config

# TTLs (seconds) per the spec.
TTL_RESEARCH = 3600   # full research result — 1 hour
TTL_PRICE = 300       # price snapshot — 5 minutes
TTL_NEWS = 1800       # news search — 30 minutes


class _MemoryTTL:
    """Tiny in-process TTL store used when Redis isn't configured."""

    def __init__(self) -> None:
        self._d: dict[str, tuple[float, str]] = {}

    def get(self, key: str) -> str | None:
        item = self._d.get(key)
        if not item:
            return None
        expires, value = item
        if expires < time.time():
            self._d.pop(key, None)
            return None
        return value

    def set(self, key: str, value: str, ex: int | None = None) -> None:
        self._d[key] = (time.time() + (ex or 3600), value)

    def ping(self) -> bool:
        return True


def _connect():
    url = config.UPSTASH_REDIS_URL
    if url and url.startswith(("redis://", "rediss://")):
        try:
            import redis

            client = redis.from_url(url, decode_responses=True, socket_timeout=5)
            client.ping()
            return client, "redis"
        except Exception:
            pass
    return _MemoryTTL(), "memory"


_CLIENT, BACKEND = _connect()


def get_cached(key: str) -> Any | None:
    try:
        raw = _CLIENT.get(key)
        return json.loads(raw) if raw else None
    except Exception:
        return None


def set_cached(key: str, value: Any, ttl: int = TTL_RESEARCH) -> None:
    try:
        _CLIENT.set(key, json.dumps(value, default=str), ex=ttl)
    except Exception:
        pass


def research_key(ticker: str) -> str:
    return f"research:{ticker.upper()}"


def chart_key(ticker: str, period: str) -> str:
    return f"chart:{ticker.upper()}:{period}"


def is_redis() -> bool:
    return BACKEND == "redis"
