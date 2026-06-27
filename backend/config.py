"""Centralised configuration and the Groq LLM factory.

Loads ``.env`` once on import. Every agent gets its LLM from :func:`get_llm`
so the model id and key live in exactly one place.
"""

from __future__ import annotations

import os
from functools import lru_cache

from dotenv import load_dotenv

# Load backend/.env relative to this file regardless of the CWD.
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))


GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")

TAVILY_API_KEY = os.getenv("TAVILY_API_KEY", "")

REDDIT_CLIENT_ID = os.getenv("REDDIT_CLIENT_ID", "")
REDDIT_CLIENT_SECRET = os.getenv("REDDIT_CLIENT_SECRET", "")
REDDIT_USER_AGENT = os.getenv("REDDIT_USER_AGENT", "StockSage/1.0")

UPSTASH_REDIS_URL = os.getenv("UPSTASH_REDIS_URL", "")
UPSTASH_REDIS_TOKEN = os.getenv("UPSTASH_REDIS_TOKEN", "")

FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")


class ConfigError(RuntimeError):
    """Raised when a required key is missing at the point it is needed."""


@lru_cache(maxsize=4)
def get_llm(temperature: float = 0.3, model: str | None = None):
    """Return a configured ChatGroq client.

    Cached per (temperature, model) so we don't rebuild the client on every
    agent invocation. Raises :class:`ConfigError` with an actionable message if
    ``GROQ_API_KEY`` is not set.
    """
    if not GROQ_API_KEY:
        raise ConfigError(
            "GROQ_API_KEY is not set. Copy backend/.env.example to backend/.env "
            "and add your key from https://console.groq.com"
        )

    # Imported lazily so modules that only need config don't pull in langchain.
    from langchain_groq import ChatGroq

    return ChatGroq(
        api_key=GROQ_API_KEY,
        model=model or GROQ_MODEL,
        temperature=temperature,
        max_retries=2,
    )
