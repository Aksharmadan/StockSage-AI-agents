"""Stage 1 — prove the agent loop works end to end.

Runs ONLY the Price Sentinel agent against a live ticker and prints every tool
call, every tool result, and the final structured analysis. If this prints real
data, then: Groq works, yfinance works, the tool-calling loop works.

    python test_loop.py            # defaults to RELIANCE
    python test_loop.py INFY       # any NSE/BSE symbol (no exchange suffix)

Note: the spec's original demo ticker TATAMOTORS no longer resolves on Yahoo
Finance after Tata Motors' 2025 demerger — RELIANCE is used as the default.
"""

from __future__ import annotations

import json
import sys

import config
from agents.price_agent import run_price_agent
from agents.runtime import print_sink


def main() -> int:
    ticker = sys.argv[1].upper() if len(sys.argv) > 1 else "RELIANCE"

    print("=" * 64)
    print(f"  STOCKSAGE · STAGE 1 · Price Sentinel loop test → {ticker}")
    print("=" * 64)

    if not config.GROQ_API_KEY:
        print(
            "\n❌ GROQ_API_KEY is not set.\n"
            "   1. cp backend/.env.example backend/.env\n"
            "   2. add your key from https://console.groq.com\n"
            "   3. re-run: python test_loop.py\n"
        )
        return 1

    print(f"\nModel: {config.GROQ_MODEL}\n")
    print("--- live agent trace ---")
    out = run_price_agent({"ticker": ticker}, sink=print_sink)

    print("\n--- final structured price_data ---")
    print(json.dumps(out["price_data"], indent=2, ensure_ascii=False))
    print("\n✅ Stage 1 complete — Groq + yfinance + tool calling all verified.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
