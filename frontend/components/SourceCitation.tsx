"use client";

import { ExternalLink } from "lucide-react";

interface Source {
  title: string;
  url: string;
}

function domain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function SourceCitation({ sources }: { sources: Source[] }) {
  const valid = sources.filter((s) => s.url && /^https?:\/\//.test(s.url));
  if (!valid.length) {
    return <div className="text-sm text-dim/60 font-mono">Live web sources appear here once News & Analyst agents run.</div>;
  }
  return (
    <div className="grid sm:grid-cols-2 gap-2.5">
      {valid.slice(0, 10).map((s, i) => {
        const d = domain(s.url);
        return (
          <a
            key={i}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="glass rounded-lg px-3 py-2.5 flex items-center gap-3 hover:border-primary/40 transition-colors group"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://www.google.com/s2/favicons?domain=${d}&sz=32`}
              alt=""
              width={16}
              height={16}
              className="shrink-0 rounded"
            />
            <div className="min-w-0">
              <div className="text-xs text-ink/90 truncate group-hover:text-primary">{s.title || d}</div>
              <div className="text-[10px] font-mono text-dim truncate">{d}</div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-dim shrink-0 ml-auto" />
          </a>
        );
      })}
    </div>
  );
}
