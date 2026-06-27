"""Fetch a web page and extract its main article text.

Strips nav/footer/scripts/ads, collapses whitespace, and caps output so we stay
well within the LLM context budget. Always returns a string — empty on failure.
"""

from __future__ import annotations

import re

import httpx
from bs4 import BeautifulSoup

_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9",
}

_STRIP_TAGS = ("script", "style", "nav", "footer", "header", "aside", "form", "noscript", "iframe")
_CONTENT_HINTS = ("article", "main", '[role="main"]', "#content", ".article-body", ".story", ".content")


def read_page(url: str, max_chars: int = 3000, timeout: float = 12.0) -> str:
    """Return the main text of ``url`` (<= ``max_chars``), or "" on any failure."""
    if not url or not url.startswith(("http://", "https://")):
        return ""
    try:
        with httpx.Client(follow_redirects=True, timeout=timeout, headers=_HEADERS) as client:
            resp = client.get(url)
            resp.raise_for_status()
            html = resp.text
    except Exception:
        return ""

    try:
        soup = BeautifulSoup(html, "lxml")
    except Exception:
        soup = BeautifulSoup(html, "html.parser")

    for tag in soup(list(_STRIP_TAGS)):
        tag.decompose()

    # Prefer a recognisable content container; fall back to <body>.
    container = None
    for selector in _CONTENT_HINTS:
        found = soup.select_one(selector)
        if found and len(found.get_text(strip=True)) > 200:
            container = found
            break
    container = container or soup.body or soup

    text = container.get_text(separator=" ", strip=True)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:max_chars]


if __name__ == "__main__":
    import sys

    target = sys.argv[1] if len(sys.argv) > 1 else "https://www.investopedia.com/terms/r/rsi.asp"
    body = read_page(target)
    print(f"[{len(body)} chars] {body[:500]}")
