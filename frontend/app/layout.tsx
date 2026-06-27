import type { Metadata } from "next";
import { Space_Grotesk, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import ParticleBackground from "@/components/ParticleBackground";
import { themeInitScript } from "@/components/ThemeToggle";
import BootSequence from "@/components/BootSequence";
import Navbar from "@/components/Navbar";
import MarketTicker from "@/components/MarketTicker";
import CommandSearch from "@/components/CommandSearch";

const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", weight: ["400", "500", "600", "700"] });
const body = Inter({ subsets: ["latin"], variable: "--font-body" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["400", "500", "700"] });

export const metadata: Metadata = {
  title: "StockSage — 8 AI agents. Every NSE/BSE stock. Real-time.",
  description:
    "8 specialized AI agents research any NSE/BSE stock in real time and deliver a structured verdict with real risk analysis. Research synthesis, not predictions.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={`${display.variable} ${body.variable} ${mono.variable} antialiased`}>
        <BootSequence />
        <ParticleBackground />
        <Navbar />
        <MarketTicker />
        <CommandSearch />
        <div className="relative z-10 pt-[92px]">{children}</div>
      </body>
    </html>
  );
}
