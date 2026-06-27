"use client";

import { useEffect, useRef } from "react";
import type { FeedItem } from "@/lib/types";

const TS = (iso: string) => {
  try { return new Date(iso).toLocaleTimeString("en-GB", { hour12: false }); } catch { return "--:--:--"; }
};

function Line({ item }: { item: FeedItem }) {
  const ts = <span className="text-dim/50">[{TS(item.timestamp)}]</span>;
  if (item.type === "tool_call")
    return <div className="text-primary/70">{ts} <span className="text-primary/90">{">"} SEARCHING:</span> {item.content}</div>;
  if (item.type === "tool_result")
    return <div className="text-ink/80">{ts} <span className="text-bull/80">← FOUND:</span> {item.content}</div>;
  if (item.type === "complete")
    return <div className="text-bull/90">{ts} <span>✓ {item.agentName}:</span> {item.content}</div>;
  if (item.type === "error")
    return <div className="text-bear/90">{ts} <span>✗ {item.agentName}:</span> {item.content}</div>;
  // finding → highlighted block
  return (
    <div className="my-1 rounded border-l-2 border-accent/60 bg-accent/5 pl-2 py-1">
      {ts} <span className="text-accent text-[10px] px-1 rounded bg-accent/15">{item.agentName}</span>{" "}
      <span className="text-ink/90">{item.content}</span>
    </div>
  );
}

export default function ResearchFeed({ feed }: { feed: FeedItem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const ordered = [...feed].reverse(); // oldest → newest (terminal order)

  useEffect(() => {
    if (ref.current) ref.current.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [feed.length]);

  return (
    <div>
      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-dim mb-2">
        <span className="live-dot" /> Live research terminal
      </div>
      <div
        ref={ref}
        className="relative rounded-lg p-3 font-mono text-[11px] leading-relaxed overflow-y-auto h-[420px]"
        style={{ background: "var(--bg-void)", border: "1px solid var(--border-dim)" }}
      >
        <div className="absolute inset-0 pointer-events-none opacity-50"
          style={{ background: "repeating-linear-gradient(0deg, var(--scanline) 0px, transparent 1px, transparent 3px)" }} />
        {ordered.length === 0 ? (
          <p className="text-dim/50">$ awaiting agent telemetry…<span className="terminal-cursor" /></p>
        ) : (
          ordered.map((item) => <Line key={item.id} item={item} />)
        )}
      </div>
    </div>
  );
}
