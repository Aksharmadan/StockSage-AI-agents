"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE } from "@/lib/api";
import { rupee, compactRupee, num } from "@/lib/format";

interface Peer {
  ticker: string; name: string; is_self: boolean;
  price: number | null; change_percent: number | null; pe: number | null;
  market_cap: number | null; roe_pct: number | null; profit_margin_pct: number | null;
}

export default function PeerComparison({ ticker }: { ticker: string }) {
  const router = useRouter();
  const [data, setData] = useState<{ sector: string | null; peers: Peer[] } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/api/peers/${ticker}`)
      .then((r) => r.json())
      .then((d) => alive && setData(d))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [ticker]);

  if (loading) return <div className="text-sm text-dim/60 font-mono">Loading sector peers…</div>;
  if (!data?.peers?.length) return <div className="text-sm text-dim/60 font-mono">No peer data for this sector.</div>;

  return (
    <div>
      <div className="text-[11px] text-dim mb-3">Sector: <span className="text-primary">{data.sector}</span></div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-dim text-[10px] uppercase tracking-wide">
              <th className="text-left font-normal py-2 pr-2">Company</th>
              <th className="text-right font-normal px-2">Price</th>
              <th className="text-right font-normal px-2">Day</th>
              <th className="text-right font-normal px-2">P/E</th>
              <th className="text-right font-normal px-2">M-Cap</th>
              <th className="text-right font-normal px-2">ROE</th>
            </tr>
          </thead>
          <tbody>
            {data.peers.map((p) => (
              <tr key={p.ticker}
                onClick={() => router.push(`/research/${p.ticker}?name=${encodeURIComponent(p.name)}`)}
                className={`border-t border-border cursor-pointer hover:bg-primary/5 transition-colors ${p.is_self ? "bg-primary/10" : ""}`}>
                <td className="py-2 pr-2">
                  <span className={`font-mono font-bold ${p.is_self ? "text-primary" : "text-ink"}`}>{p.ticker}</span>
                  {p.is_self && <span className="ml-1.5 text-[9px] text-primary">●</span>}
                </td>
                <td className="text-right font-mono px-2 text-ink/80">{p.price ? rupee(p.price, 0) : "—"}</td>
                <td className={`text-right font-mono px-2 ${(p.change_percent ?? 0) >= 0 ? "price-up" : "price-down"}`}>{p.change_percent != null ? `${p.change_percent >= 0 ? "+" : ""}${p.change_percent.toFixed(1)}%` : "—"}</td>
                <td className="text-right font-mono px-2 text-ink/80">{p.pe != null ? num(p.pe, 1) : "—"}</td>
                <td className="text-right font-mono px-2 text-dim">{p.market_cap ? compactRupee(p.market_cap) : "—"}</td>
                <td className="text-right font-mono px-2 text-ink/80">{p.roe_pct != null ? `${num(p.roe_pct, 1)}%` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
