"""Shared agent runtime: streaming event emitter + a generic tool-calling loop.

Both Stage-1's terminal harness and the production SSE layer use the same
``Emitter`` interface, so an agent streams identically whether it's printing to
a console or pushing onto an asyncio queue.
"""

from __future__ import annotations

import re
import time
from datetime import datetime, timezone
from typing import Any, Callable, Iterable

from langchain_core.messages import AIMessage, BaseMessage, ToolMessage

# An event sink: receives a fully-formed event dict.
EventSink = Callable[[dict[str, Any]], None]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class Emitter:
    """Per-agent streaming helper.

    Wraps an event sink and stamps every event with the agent name, a UTC
    timestamp, and an event type. ``sink`` may be ``None`` (events are dropped),
    a ``print``-style callback, or a coroutine-safe queue ``put``.
    """

    def __init__(self, agent: str, sink: EventSink | None = None):
        self.agent = agent
        self._sink = sink
        self._t0 = time.perf_counter()

    def _emit(self, event_type: str, data: dict[str, Any] | None = None) -> None:
        if self._sink is None:
            return
        self._sink(
            {
                "event_type": event_type,
                "agent": self.agent,
                "data": data or {},
                "timestamp": _now_iso(),
            }
        )

    # -- lifecycle events -----------------------------------------------------
    def start(self, message: str = "") -> None:
        self._t0 = time.perf_counter()
        self._emit("agent_start", {"message": message})

    def thinking(self, text: str) -> None:
        self._emit("agent_thinking", {"text": text})

    def tool_call(self, name: str, args: dict[str, Any]) -> None:
        self._emit("tool_call", {"tool": name, "args": args})

    def tool_result(self, name: str, preview: str) -> None:
        self._emit("tool_result", {"tool": name, "preview": preview})

    def finding(self, text: str) -> None:
        """A noteworthy mid-run discovery worth surfacing in the live feed."""
        self._emit("agent_finding", {"text": text})

    def complete(self, summary: str, payload: dict[str, Any] | None = None) -> dict:
        duration = round(time.perf_counter() - self._t0, 2)
        self._emit("agent_complete", {"summary": summary, "duration_s": duration})
        return {"summary": summary, "duration_s": duration, **(payload or {})}

    def error(self, message: str) -> None:
        self._emit("error", {"message": message})

    @property
    def elapsed(self) -> float:
        return round(time.perf_counter() - self._t0, 2)


def run_agent_loop(
    llm_with_tools,
    tool_map: dict[str, Callable[..., Any]],
    messages: list[BaseMessage],
    emitter: Emitter,
    max_steps: int = 6,
) -> tuple[str, list[dict[str, Any]]]:
    """Drive a ReAct-style tool-calling loop until the model stops calling tools.

    Returns ``(final_text, tool_results)`` where ``tool_results`` is a list of
    ``{"tool": name, "args": {...}, "result": <python object>}`` for everything
    the model invoked — useful for capturing raw data the model fetched.
    """
    collected: list[dict[str, Any]] = []

    for _ in range(max_steps):
        ai: AIMessage = llm_with_tools.invoke(messages)
        messages.append(ai)

        tool_calls = getattr(ai, "tool_calls", None) or []
        if not tool_calls:
            return (ai.content or "").strip(), collected

        for call in tool_calls:
            name = call["name"]
            args = call.get("args", {}) or {}
            emitter.tool_call(name, args)
            fn = tool_map.get(name)
            if fn is None:
                result: Any = f"Unknown tool: {name}"
            else:
                try:
                    result = fn(**args)
                except Exception as exc:  # surface, don't crash the loop
                    result = f"Tool '{name}' failed: {exc}"
            collected.append({"tool": name, "args": args, "result": result})
            emitter.tool_result(name, _preview(result))
            messages.append(ToolMessage(content=_stringify(result), tool_call_id=call["id"]))

    # Hit the step cap — return whatever the last assistant message said.
    last_ai = next((m for m in reversed(messages) if isinstance(m, AIMessage)), None)
    return ((last_ai.content if last_ai else "") or "").strip(), collected


def rate_limit_message(exc: Exception) -> str | None:
    """If ``exc`` is a Groq rate-limit (429), return a user-friendly message; else None."""
    text = str(exc)
    if "429" in text or "rate_limit" in text or "RateLimit" in type(exc).__name__:
        retry = ""
        match = re.search(r"try again in ([0-9hms.]+)", text)
        if match:
            retry = f" Try again in {match.group(1).strip().rstrip('.')}."
        if "per day" in text or "TPD" in text:
            return f"Groq daily free-tier token limit reached.{retry} Resets daily, or upgrade at console.groq.com/settings/billing."
        return f"Groq rate limit hit.{retry}"
    return None


def safe_structured(llm, schema, system: str, human: str, attempts: int = 3,
                    on_error: Callable[[Exception], None] | None = None) -> dict | None:
    """Call ``llm.with_structured_output(schema)`` and return ``model_dump()``.

    Retries a few times because Groq's structured-output occasionally returns
    malformed JSON for complex/nested schemas — a transient failure a retry
    usually clears. Returns ``None`` only if every attempt fails; ``on_error`` (if
    given) receives the final exception so callers can craft a specific message.
    """
    from langchain_core.messages import HumanMessage, SystemMessage

    structured = llm.with_structured_output(schema)
    messages = [SystemMessage(content=system), HumanMessage(content=human)]
    last_exc: Exception | None = None
    for i in range(attempts):
        try:
            return structured.invoke(messages).model_dump()
        except Exception as exc:
            last_exc = exc
            # Don't waste retries on a hard daily cap.
            if rate_limit_message(exc) and "per day" in str(exc):
                break
    if on_error and last_exc is not None:
        on_error(last_exc)
    return None


def _stringify(result: Any) -> str:
    import json

    try:
        return json.dumps(result, default=str)[:6000]
    except (TypeError, ValueError):
        return str(result)[:6000]


def _preview(result: Any, limit: int = 240) -> str:
    text = _stringify(result)
    return text[:limit] + ("…" if len(text) > limit else "")


def print_sink(event: dict[str, Any]) -> None:
    """A console sink for Stage-1 / debugging."""
    et = event["event_type"]
    agent = event["agent"]
    data = event["data"]
    icons = {
        "agent_start": "▶",
        "agent_thinking": "…",
        "tool_call": "🔧",
        "tool_result": "📥",
        "agent_finding": "✨",
        "agent_complete": "✅",
        "error": "❌",
    }
    icon = icons.get(et, "•")
    if et == "tool_call":
        print(f"  {icon} [{agent}] CALL {data['tool']}({data['args']})")
    elif et == "tool_result":
        print(f"  {icon} [{agent}] {data['tool']} -> {data['preview']}")
    elif et == "agent_complete":
        print(f"  {icon} [{agent}] DONE in {data['duration_s']}s — {data['summary']}")
    elif et in ("agent_thinking", "agent_finding"):
        print(f"  {icon} [{agent}] {data.get('text', '')}")
    elif et == "error":
        print(f"  {icon} [{agent}] ERROR: {data['message']}")
    else:
        print(f"  {icon} [{agent}] {et}: {data}")
