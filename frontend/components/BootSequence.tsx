"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const LOGO = "STOCKSAGE";
const LINES = [
  "> INITIALIZING MARKET INTELLIGENCE ENGINE...",
  "> LOADING NSE/BSE UNIVERSE — 2,350 STOCKS",
  "> CONNECTING AGENT NETWORK — 8 AGENTS ONLINE",
  "> CALIBRATING RISK MODELS...",
  "> FETCHING LIVE MARKET DATA...",
  "> SYSTEM READY.",
];

export default function BootSequence() {
  const [show, setShow] = useState(false);
  const [typed, setTyped] = useState("");
  const [lines, setLines] = useState<string[]>([]);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem("stocksage-booted")) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { sessionStorage.setItem("stocksage-booted", "1"); return; }

    // NOTE: flag is set at the END (not start) so React StrictMode's mount→
    // cleanup→mount cycle doesn't freeze the boot at a partial state.
    setShow(true);
    setTyped(""); setLines([]); setFlash(false);
    const timers: ReturnType<typeof setTimeout>[] = [];
    let i = 0;
    const logo = setInterval(() => {
      i += 1;
      setTyped(LOGO.slice(0, i));
      if (i >= LOGO.length) {
        clearInterval(logo);
        let j = 0;
        const log = setInterval(() => {
          setLines((p) => [...p, LINES[j]]);
          j += 1;
          if (j >= LINES.length) {
            clearInterval(log);
            timers.push(setTimeout(() => {
              setFlash(true);
              timers.push(setTimeout(() => { sessionStorage.setItem("stocksage-booted", "1"); setShow(false); }, 130));
            }, 420));
          }
        }, 190);
      }
    }, 90);
    return () => { clearInterval(logo); timers.forEach(clearTimeout); };
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="boot"
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          className="fixed inset-0 z-[200] grid place-items-center bg-black"
          style={{ fontFamily: "var(--font-mono)" }}
        >
          {/* scanlines */}
          <div className="absolute inset-0 pointer-events-none opacity-60"
            style={{ background: "repeating-linear-gradient(0deg, rgba(0,200,255,0.04) 0px, transparent 1px, transparent 3px)" }} />
          <div className="relative w-full max-w-xl px-6">
            <div className="text-center mb-8">
              <span className="font-display font-bold tracking-[0.2em] text-4xl sm:text-5xl"
                style={{ color: "#00ff9d", textShadow: "0 0 24px rgba(0,255,157,0.55)", animation: "crt-flicker 3s infinite" }}>
                {typed}
                <span style={{ animation: "type-caret 0.7s step-end infinite" }}>_</span>
              </span>
            </div>
            <div className="text-[12px] sm:text-sm leading-relaxed" style={{ color: "#00c8ff", textShadow: "0 0 12px rgba(0,200,255,0.4)" }}>
              {lines.map((l, idx) => (
                <motion.div key={idx} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.15 }}>
                  {l}
                </motion.div>
              ))}
            </div>
          </div>
          {flash && <div className="absolute inset-0 bg-white" style={{ animation: "fade-up 0.12s reverse" }} />}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
