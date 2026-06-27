"use client";

import { useEffect, useRef, useState } from "react";

// Typewriter that re-types whenever `text` changes. Falls back to instant
// rendering under prefers-reduced-motion.
export default function StreamingText({ text, className = "", speed = 18 }: { text: string; className?: string; speed?: number }) {
  const [shown, setShown] = useState(text);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    if (reduced.current) {
      setShown(text);
      return;
    }
    let i = 0;
    setShown("");
    const id = setInterval(() => {
      i += 1;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, speed]);

  return (
    <span className={className}>
      {shown}
      <span className="inline-block w-[7px] h-[1em] -mb-[2px] ml-[2px] bg-primary/80 animate-blink align-middle" />
    </span>
  );
}
