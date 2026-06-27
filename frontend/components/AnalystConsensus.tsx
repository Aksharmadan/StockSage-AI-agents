"use client";

import { rupee } from "@/lib/format";

interface Call {
  brokerage: string;
  rating: string;
  target: number | null;
  rationale: string;
}

function ratingColor(r: string) {
  const x = (r || "").toLowerCase();
  if (x.includes("buy") || x.includes("accumulate") || x.includes("add")) return "#00ff88";
  if (x.includes("sell") || x.includes("reduce")) return "#ff3366";
  return "#f59e0b";
}

export default function AnalystConsensus({ data }: { data: Record<string, unknown> }) {
  const available = data?.available !== false;
  const consensus = (data?.consensus_rating as string) || "Unknown";
  const avg = data?.average_target_price as number | null;
  const high = data?.highest_target as number | null;
  const low = data?.lowest_target as number | null;
  const calls = (data?.notable_calls as Call[]) || [];

  if (!available || consensus === "Unknown") {
    return (
      <div className="text-sm text-dim/60 font-mono">
        Analyst coverage unavailable — add a Tavily key to enable brokerage tracking.
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3 mb-5">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-dim mb-1">Consensus</div>
          <div className="font-display font-semibold text-xl" style={{ color: ratingColor(consensus) }}>
            {consensus}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-dim mb-1">Avg target</div>
          <div className="font-mono text-xl text-primary">{rupee(avg)}</div>
        </div>
        {(low || high) && (
          <div>
            <div className="text-[10px] uppercase tracking-widest text-dim mb-1">Range</div>
            <div className="font-mono text-sm text-dim">
              {rupee(low)} <span className="text-dim/50">—</span> {rupee(high)}
            </div>
          </div>
        )}
      </div>

      {calls.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-2.5">
          {calls.slice(0, 6).map((c, i) => (
            <div key={i} className="glass rounded-lg p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm text-ink truncate">{c.brokerage}</span>
                <span className="text-xs font-mono px-2 py-0.5 rounded-full border" style={{ color: ratingColor(c.rating), borderColor: `${ratingColor(c.rating)}55` }}>
                  {c.rating}
                </span>
              </div>
              {c.target != null && <div className="font-mono text-primary text-sm mt-1">{rupee(c.target)}</div>}
              {c.rationale && <p className="text-xs text-dim mt-1 line-clamp-2">{c.rationale}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
