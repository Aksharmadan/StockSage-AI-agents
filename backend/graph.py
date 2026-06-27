"""LangGraph orchestration for StockSage.

Flow:  START → [price, news, fundamentals, sentiment, analyst]  (parallel)
                         → verdict → END

The five research agents run in one superstep; ``verdict`` waits for all of them
(it has an incoming edge from each). Every node is wrapped so a failure records an
error and returns an empty update instead of aborting the whole run.

Streaming: the SSE layer passes a thread-safe ``sink`` callable via
``config={"configurable": {"sink": sink}}``; each node forwards it to its agent so
events flow out live while the graph executes.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Any, Callable

from langchain_core.runnables import RunnableConfig
from langgraph.graph import END, START, StateGraph

from agents.analyst_agent import run_analyst_agent
from agents.datasource_agent import run_datasource_agent
from agents.fundamentals_agent import run_fundamentals_agent
from agents.news_agent import run_news_agent
from agents.pattern_agent import run_pattern_agent
from agents.price_agent import run_price_agent
from agents.sentiment_agent import run_sentiment_agent
from agents.verdict_agent import run_verdict_agent
from models.state import AgentState, new_state

# node name -> agent runner. All run in parallel (START -> node -> verdict).
_RESEARCH_AGENTS: dict[str, Callable[..., dict]] = {
    "price": run_price_agent,
    "news": run_news_agent,
    "fundamentals": run_fundamentals_agent,
    "sentiment": run_sentiment_agent,
    "analyst": run_analyst_agent,
    "pattern": run_pattern_agent,
    "datasource": run_datasource_agent,
}


def _sink_from_config(config: RunnableConfig | None):
    if not config:
        return None
    return (config.get("configurable") or {}).get("sink")


def _make_node(name: str, runner: Callable[..., dict]):
    """Wrap an agent runner into a fault-tolerant LangGraph node."""

    def node(state: AgentState, config: RunnableConfig = None) -> dict[str, Any]:
        sink = _sink_from_config(config)
        try:
            return runner(dict(state), sink=sink)
        except Exception as exc:  # never let one agent kill the run
            if sink:
                sink({"event_type": "error", "agent": name,
                      "data": {"message": f"{type(exc).__name__}: {exc}"}, "timestamp": ""})
            return {"errors": [{"agent": name, "error": f"{type(exc).__name__}: {exc}"}]}

    node.__name__ = f"{name}_node"
    return node


@lru_cache(maxsize=1)
def build_graph():
    """Compile (once) and return the StockSage research graph."""
    g = StateGraph(AgentState)

    for name, runner in _RESEARCH_AGENTS.items():
        g.add_node(name, _make_node(name, runner))
        g.add_edge(START, name)          # fan out
        g.add_edge(name, "verdict")      # fan in

    g.add_node("verdict", _make_node("verdict", run_verdict_agent))
    g.add_edge("verdict", END)

    return g.compile()


def run_research(ticker: str, company_name: str = "", sink: Callable | None = None) -> AgentState:
    """Run the full research graph synchronously and return the final state."""
    graph = build_graph()
    initial = new_state(ticker, company_name)
    config = {"configurable": {"sink": sink}} if sink else None
    # Higher recursion limit headroom; our graph is shallow so default is fine.
    return graph.invoke(initial, config=config)


if __name__ == "__main__":
    import json
    import sys
    import time

    from agents.runtime import print_sink

    tk = sys.argv[1].upper() if len(sys.argv) > 1 else "RELIANCE"
    name = sys.argv[2] if len(sys.argv) > 2 else "Reliance Industries"

    print("=" * 64)
    print(f"  STOCKSAGE · FULL GRAPH · {tk} ({name})")
    print("=" * 64)
    t0 = time.perf_counter()
    final = run_research(tk, name, sink=print_sink)
    dt = round(time.perf_counter() - t0, 2)

    print(f"\n=== completed in {dt}s ===")
    print(f"errors: {final.get('errors', [])}")
    print("\n=== VERDICT ===")
    print(json.dumps(final.get("verdict", {}), indent=2, ensure_ascii=False))
