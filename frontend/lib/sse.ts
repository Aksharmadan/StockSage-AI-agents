"use client";

import { useEffect, useRef, useState } from "react";
import { startResearch, streamUrl } from "./api";
import { initialAgents } from "./agents";
import { setActivity, triggerBurst } from "./store";
import type { AgentStatus, FeedItem, ResearchResult, SSEEvent, VerdictData } from "./types";

export interface ResearchStreamState {
  agents: Record<string, AgentStatus>;
  feed: FeedItem[];
  verdict: VerdictData | null;
  result: ResearchResult | null;
  isComplete: boolean;
  error: string | null;
  cached: boolean;
  progress: number; // 0..1 across the 6 agents
}

function blank(): ResearchStreamState {
  return {
    agents: initialAgents(),
    feed: [],
    verdict: null,
    result: null,
    isComplete: false,
    error: null,
    cached: false,
    progress: 0,
  };
}

const agentName = (agents: Record<string, AgentStatus>, key: string) => agents[key]?.name || key;

export function useResearchStream(ticker: string, companyName?: string): ResearchStreamState {
  const [state, setState] = useState<ResearchStreamState>(blank);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!ticker) return;
    // `cancelled` makes this StrictMode-safe: the first (throwaway) mount's async
    // POST resolves after cleanup, sees cancelled, and never opens its EventSource.
    let cancelled = false;

    const push = (item: Omit<FeedItem, "id" | "timestamp">) =>
      setState((s) => ({
        ...s,
        feed: [
          { ...item, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, timestamp: new Date().toISOString() },
          ...s.feed,
        ].slice(0, 80),
      }));

    const updateAgent = (key: string, patch: Partial<AgentStatus>) =>
      setState((s) => {
        if (!s.agents[key]) return s;
        const agents = { ...s.agents, [key]: { ...s.agents[key], ...patch } };
        const done = Object.values(agents).filter((a) => a.phase === "complete" || a.phase === "error").length;
        const active = Object.values(agents).filter((a) => a.phase === "active").length;
        setActivity(Math.min(1, active / 4));
        return { ...s, agents, progress: done / Object.keys(agents).length };
      });

    const handle = (evt: SSEEvent) => {
      const { event_type, agent, data } = evt;
      switch (event_type) {
        case "agent_start":
          updateAgent(agent, { phase: "active", currentThought: String(data.message || "Working…") });
          break;
        case "agent_thinking":
          updateAgent(agent, { currentThought: String(data.text || "") });
          break;
        case "tool_call":
          updateAgent(agent, { currentThought: `Calling ${data.tool}…` });
          push({ agent, agentName: agentName(state.agents, agent), type: "tool_call",
            content: `${data.tool}(${Object.values((data.args as object) || {}).join(", ")})` });
          break;
        case "tool_result":
          updateAgent(agent, { currentThought: `${data.tool} returned data` });
          push({ agent, agentName: agentName(state.agents, agent), type: "tool_result", content: `${data.tool}: ${String(data.preview || "").slice(0, 160)}` });
          break;
        case "agent_finding":
          updateAgent(agent, { currentThought: String(data.text || "") });
          push({ agent, agentName: agentName(state.agents, agent), type: "finding", content: String(data.text || "") });
          break;
        case "agent_complete":
          updateAgent(agent, {
            phase: "complete",
            summary: String(data.summary || ""),
            durationS: typeof data.duration_s === "number" ? data.duration_s : null,
            currentThought: "",
          });
          push({ agent, agentName: agentName(state.agents, agent), type: "complete", content: String(data.summary || "Complete") });
          break;
        case "error":
          if (agent === "system") {
            setState((s) => ({ ...s, error: String(data.message || "Research error") }));
          } else {
            updateAgent(agent, { note: String(data.message || "Unavailable") });
            push({ agent, agentName: agentName(state.agents, agent), type: "error", content: String(data.message || "Unavailable") });
          }
          break;
        case "research_complete": {
          const result = data as unknown as ResearchResult;
          setActivity(0);
          triggerBurst();
          setState((s) => {
            const agents = { ...s.agents };
            for (const k of Object.keys(agents)) {
              if (agents[k].phase === "idle" || agents[k].phase === "active") {
                agents[k] = { ...agents[k], phase: "complete" };
              }
            }
            return {
              ...s,
              agents,
              result,
              verdict: result.verdict || null,
              cached: !!result.cached,
              isComplete: true,
              progress: 1,
            };
          });
          break;
        }
        case "done":
          esRef.current?.close();
          break;
        default:
          break;
      }
    };

    (async () => {
      try {
        const { session_id } = await startResearch(ticker, companyName);
        if (cancelled) return;
        const es = new EventSource(streamUrl(session_id));
        esRef.current = es;
        es.onmessage = (e) => {
          try {
            handle(JSON.parse(e.data) as SSEEvent);
          } catch {
            /* ignore malformed frame */
          }
        };
        es.onerror = () => {
          // EventSource auto-reconnects on transient drops; only surface an error
          // if we never completed and the connection is permanently closed.
          if (es.readyState === EventSource.CLOSED) {
            setState((s) => (s.isComplete ? s : { ...s, error: s.error || "Connection lost. Please retry." }));
          }
        };
      } catch (err) {
        if (!cancelled) setState((s) => ({ ...s, error: (err as Error).message }));
      }
    })();

    return () => {
      cancelled = true;
      esRef.current?.close();
      setActivity(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticker]);

  return state;
}
