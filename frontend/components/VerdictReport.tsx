"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Quote, ShieldAlert, Clock, Database, Shapes, Gauge, BarChart2, LineChart, Calendar } from "lucide-react";
import type { NewsItem, ResearchResult } from "@/lib/types";
import { rupee } from "@/lib/format";
import StockChart from "./StockChart";
import QuickStats from "./QuickStats";
import CountUp from "./CountUp";
import BullBearPanel from "./BullBearPanel";
import RiskMeter from "./RiskMeter";
import AnalystConsensus from "./AnalystConsensus";
import SentimentGauge from "./SentimentGauge";
import KeyCatalysts from "./KeyCatalysts";
import SourceCitation from "./SourceCitation";
import PatternPanel from "./PatternPanel";
import TechnicalSignalsPanel from "./TechnicalSignalsPanel";
import VolumeIntelligence from "./VolumeIntelligence";
import DeepFundamentals from "./DeepFundamentals";
import PeerComparison from "./PeerComparison";

function Section({ title, icon, children, delay = 0 }: { title?: string; icon?: React.ReactNode; children: React.ReactNode; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5, delay }}
      className="glass-strong rounded-2xl p-5 sm:p-6"
    >
      {title && (
        <h2 className="flex items-center gap-2 font-display font-semibold text-ink mb-4 text-sm uppercase tracking-widest">
          {icon}
          {title}
        </h2>
      )}
      {children}
    </motion.section>
  );
}

export default function VerdictReport({ result }: { result: ResearchResult }) {
  const v = result.verdict;
  const price = result.price_data || {};
  const change = (price.change_percent as number) ?? 0;
  const up = change >= 0;

  const newsItems: NewsItem[] = Array.isArray(result.news_data)
    ? (result.news_data as NewsItem[])
    : ((result.news_data as { items?: NewsItem[] })?.items ?? []);

  const pattern = result.pattern_data || {};
  const patterns = pattern.patterns || [];
  const sr = pattern.support_resistance || [];

  // Sources grouped by type with reliability tiers.
  const analyst = result.analyst_data || {};
  const calls = (analyst.notable_calls as { brokerage?: string }[]) || [];
  const sourceGroups = [
    { label: "📊 Market Data", tier: "var(--bull)", items: [
      { title: `${result.ticker} — Yahoo Finance / NSE`, url: `https://finance.yahoo.com/quote/${result.ticker}.NS` },
      { title: `${result.company_name} — Screener.in`, url: `https://www.screener.in/company/${result.ticker}/` },
    ] },
    { label: "📰 News Sources", tier: "var(--cyan)", items: newsItems.map((n) => ({ title: n.headline, url: n.source_url })) },
    { label: "🏦 Analyst Reports", tier: "var(--gold)", items: calls.map((c) => ({ title: `${c.brokerage || "Brokerage"} research`, url: `https://www.google.com/search?q=${encodeURIComponent((c.brokerage || "") + " " + result.company_name + " target")}` })) },
  ].filter((g) => g.items.length);

  const fund = result.fundamentals_data || {};
  const strengths = (fund.key_strengths as string[]) || [];
  const concerns = (fund.key_concerns as string[]) || [];
  const conviction = v?.conviction_score ?? 5;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="space-y-5"
    >
      {/* Header */}
      <div className="glass-strong rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink">{result.company_name}</h1>
            <span className="font-mono text-xs text-dim border border-border rounded px-2 py-0.5">{result.ticker}</span>
          </div>
          <div className="flex items-center gap-3 mt-2">
            <span className="font-mono text-2xl text-ink">
              {typeof price.current_price === "number" ? <CountUp value={price.current_price} format={(n) => rupee(n)} /> : "—"}
            </span>
            <span className={`font-mono text-sm ${up ? "price-up" : "price-down"}`}>
              {up ? "▲" : "▼"} {Math.abs(change).toFixed(2)}%
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className="inline-flex items-center gap-1.5 text-bull text-xs font-mono tracking-widest border border-bull/40 bg-bull/10 rounded-full px-3 py-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> RESEARCH COMPLETE
          </span>
          <div className="flex items-center gap-2 text-[10px] font-mono text-dim">
            <span>Conviction: <span className="text-primary">{conviction}/10</span></span>
            <span>· Confidence: <span className="text-primary">{v?.confidence_level || "—"}</span></span>
            {result.cached && (
              <span className="inline-flex items-center gap-1 text-accent"><Database className="w-3 h-3" /> cached</span>
            )}
          </div>
        </div>
      </div>

      {/* Candlestick chart + stats */}
      <Section title="Price Action · Candlesticks" icon={<LineChart className="w-4 h-4 text-primary" />} delay={0.05}>
        <StockChart data={result.chart || []} patterns={patterns} supportResistance={sr} />
        <div className="mt-4">
          <QuickStats price={price} />
        </div>
      </Section>

      {/* Technical + Fundamental read with conviction */}
      {(v?.technical_verdict || v?.fundamental_verdict) && (
        <div className="grid md:grid-cols-2 gap-5">
          <Section title="Technical Read" icon={<BarChart2 className="w-4 h-4 text-primary" />}>
            <p className="text-sm text-dim leading-relaxed">{v?.technical_verdict}</p>
          </Section>
          <Section title="Fundamental Read" icon={<LineChart className="w-4 h-4 text-bull" />}>
            <p className="text-sm text-dim leading-relaxed">{v?.fundamental_verdict}</p>
          </Section>
        </div>
      )}

      {/* Chart patterns detected */}
      <Section title="Chart Patterns Detected" icon={<Shapes className="w-4 h-4 text-gold" />} delay={0.05}>
        <PatternPanel patterns={patterns} />
        {pattern.net_bias && (
          <div className="mt-3 text-xs font-mono text-dim">
            Net pattern bias: <span style={{ color: pattern.net_bias === "bullish" ? "var(--bull)" : pattern.net_bias === "bearish" ? "var(--bear)" : "var(--gold)" }}>{pattern.net_bias.toUpperCase()}</span>
          </div>
        )}
      </Section>

      {/* Technical signals grid + volume intelligence */}
      <div className="grid md:grid-cols-2 gap-5">
        <Section title="Technical Signals" icon={<Gauge className="w-4 h-4 text-primary" />}>
          <TechnicalSignalsPanel price={price} datasource={result.datasource_data} />
        </Section>
        <Section title="Volume Intelligence" icon={<BarChart2 className="w-4 h-4 text-accent" />}>
          <VolumeIntelligence chart={result.chart || []} />
        </Section>
      </div>

      {/* Bull vs Bear */}
      <Section delay={0.05}>
        <BullBearPanel bull={v?.bull_case || []} bear={v?.bear_case || []} />
      </Section>

      {/* Risk + Sentiment */}
      <div className="grid md:grid-cols-2 gap-5">
        <Section title="Risk Rating" icon={<ShieldAlert className="w-4 h-4 text-accent" />}>
          <RiskMeter risk={v?.risk_rating ?? 5} />
          <p className="text-xs text-dim mt-4 leading-relaxed">{v?.risk_explanation}</p>
          {!!v?.risk_breakdown?.length && (
            <div className="mt-4 space-y-2 border-t border-border pt-3">
              <div className="text-[10px] uppercase tracking-widest text-dim mb-1">Computed from live data</div>
              {v.risk_breakdown.map((b) => {
                const c = b.score >= 67 ? "var(--bear)" : b.score >= 34 ? "var(--gold)" : "var(--bull)";
                return (
                  <div key={b.factor} className="flex items-center gap-2">
                    <span className="text-[11px] text-ink w-28 shrink-0 truncate">{b.factor}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-border overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${b.score}%`, background: c }} />
                    </div>
                    <span className="text-[10px] font-mono text-dim w-32 shrink-0 truncate text-right">{b.note}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Section>
        <Section title="Retail Sentiment">
          <SentimentGauge data={result.sentiment_data || {}} />
          {(strengths.length > 0 || concerns.length > 0) && (
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-bull mb-1.5">Strengths</div>
                <ul className="space-y-1">
                  {strengths.slice(0, 3).map((s, i) => (
                    <li key={i} className="text-xs text-dim">• {s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-bear mb-1.5">Concerns</div>
                <ul className="space-y-1">
                  {concerns.slice(0, 3).map((s, i) => (
                    <li key={i} className="text-xs text-dim">• {s}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </Section>
      </div>

      {/* Deep fundamentals (Screener.in-style) */}
      <Section title="Deep Fundamentals" icon={<LineChart className="w-4 h-4 text-bull" />}>
        <DeepFundamentals
          fundamentals={(fund.raw_screener as Record<string, unknown>) || {}}
          health={(result.datasource_data?.financial_health as Record<string, unknown>) || {}}
        />
      </Section>

      {/* Peer comparison */}
      <Section title="Peer Comparison" icon={<BarChart2 className="w-4 h-4 text-primary" />}>
        <PeerComparison ticker={result.ticker} />
      </Section>

      {/* Analyst */}
      <Section title="Analyst Consensus">
        <AnalystConsensus data={result.analyst_data || {}} />
      </Section>

      {/* Catalysts */}
      <Section title="Key Catalysts · Next 30 Days" icon={<Clock className="w-4 h-4 text-primary" />}>
        <KeyCatalysts catalysts={v?.key_catalysts || []} />
        {v?.catalysts_analysis && <p className="mt-4 text-xs text-dim leading-relaxed border-t border-border pt-3">{v.catalysts_analysis}</p>}
      </Section>

      {/* Two-horizon outlook */}
      {(v?.time_horizon_2weeks || v?.time_horizon_3months) && (
        <div className="grid md:grid-cols-2 gap-5">
          <Section title="Next 2 Weeks" icon={<Calendar className="w-4 h-4 text-accent" />}>
            <p className="text-sm text-dim leading-relaxed">{v?.time_horizon_2weeks || v?.time_horizon}</p>
          </Section>
          <Section title="Next 3 Months" icon={<Calendar className="w-4 h-4 text-primary" />}>
            <p className="text-sm text-dim leading-relaxed">{v?.time_horizon_3months || v?.time_horizon}</p>
          </Section>
        </div>
      )}

      {/* Plain English Verdict — the premium card */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="rounded-2xl p-6 sm:p-8 relative overflow-hidden border border-primary/30"
        style={{ background: "linear-gradient(135deg, var(--cyan-dim), color-mix(in srgb, var(--violet) 12%, transparent))" }}
      >
        <div className="absolute inset-0 grid-overlay opacity-30 pointer-events-none" />
        <motion.div
          className="absolute -inset-y-10 w-1/3 pointer-events-none"
          style={{ background: "linear-gradient(90deg, transparent, var(--cyan-dim), transparent)", filter: "blur(8px)" }}
          animate={{ x: ["-40%", "340%"] }}
          transition={{ duration: 6, ease: "easeInOut", repeat: Infinity, repeatDelay: 2 }}
        />
        <div className="relative">
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-primary mb-4">
            <Quote className="w-4 h-4" /> What should I think about this stock?
          </div>
          <p className="font-body text-lg sm:text-xl leading-relaxed text-ink">{v?.plain_english_verdict}</p>
          <p className="mt-5 text-[11px] text-dim/70 font-mono">
            Research synthesis from 7 AI agents · Not financial advice · Do your own diligence.
          </p>
        </div>
      </motion.section>

      {/* Sources — grouped by type with reliability tiers */}
      <Section title="Sources" delay={0.05}>
        <div className="space-y-4">
          {sourceGroups.map((g) => (
            <div key={g.label}>
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-dim mb-2">
                <span className="w-2 h-2 rounded-full" style={{ background: g.tier }} /> {g.label}
              </div>
              <SourceCitation sources={g.items} />
            </div>
          ))}
        </div>
      </Section>
    </motion.div>
  );
}
