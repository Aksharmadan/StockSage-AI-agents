import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // CSS-var-backed so light/dark themes flip live; channel triplets keep
        // Tailwind alpha modifiers (e.g. bg-primary/20) working.
        bg: "rgb(var(--bg-base-rgb) / <alpha-value>)",
        void: "rgb(var(--bg-void-rgb) / <alpha-value>)",
        surface: "rgb(var(--bg-surface-rgb) / <alpha-value>)",
        "surface-2": "rgb(var(--bg-elevated-rgb) / <alpha-value>)",
        elevated: "rgb(var(--bg-elevated-rgb) / <alpha-value>)",
        border: "var(--border-dim)",
        "border-glow": "var(--border-glow)",
        primary: "rgb(var(--cyan-rgb) / <alpha-value>)",
        cyan: "rgb(var(--cyan-rgb) / <alpha-value>)",
        secondary: "rgb(var(--violet-rgb) / <alpha-value>)",
        violet: "rgb(var(--violet-rgb) / <alpha-value>)",
        accent: "rgb(var(--gold-rgb) / <alpha-value>)",
        gold: "rgb(var(--gold-rgb) / <alpha-value>)",
        bull: "rgb(var(--bull-rgb) / <alpha-value>)",
        bear: "rgb(var(--bear-rgb) / <alpha-value>)",
        ink: "rgb(var(--text-primary-rgb) / <alpha-value>)",
        dim: "rgb(var(--text-secondary-rgb) / <alpha-value>)",
        muted: "rgb(var(--text-muted-rgb) / <alpha-value>)",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        glow: "0 0 24px rgba(0,212,255,0.25)",
        "glow-lg": "0 0 48px rgba(0,212,255,0.30)",
        bull: "0 0 24px rgba(0,255,136,0.25)",
        bear: "0 0 24px rgba(255,51,102,0.25)",
      },
      keyframes: {
        "pulse-glow": {
          "0%,100%": { boxShadow: "0 0 0 rgba(0,212,255,0)", borderColor: "rgba(0,212,255,0.35)" },
          "50%": { boxShadow: "0 0 28px rgba(0,212,255,0.45)", borderColor: "rgba(0,212,255,0.9)" },
        },
        "slow-pulse": { "0%,100%": { opacity: "0.55" }, "50%": { opacity: "1" } },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        scan: {
          "0%": { transform: "translateY(-120%)", opacity: "0" },
          "50%": { opacity: "0.8" },
          "100%": { transform: "translateY(120%)", opacity: "0" },
        },
        blink: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0" } },
      },
      animation: {
        "pulse-glow": "pulse-glow 1.6s ease-in-out infinite",
        "slow-pulse": "slow-pulse 2.4s ease-in-out infinite",
        "fade-up": "fade-up 0.5s ease-out both",
        scan: "scan 2.2s linear infinite",
        blink: "blink 1s step-end infinite",
      },
    },
  },
  plugins: [],
};
export default config;
