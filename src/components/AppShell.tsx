"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { useGameStore } from "@/store/gameStore";
import { xpProgressInLevel } from "@/lib/constants";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/training", label: "Training" },
  { href: "/quiz", label: "Quiz" },
  { href: "/tactical", label: "Tactical IQ" },
  { href: "/skills", label: "Skills" },
  { href: "/match", label: "Match" },
  { href: "/achievements", label: "Achievements" },
  { href: "/progress", label: "Progress" },
  { href: "/shop", label: "Shop" },
  { href: "/leaderboards", label: "Ranks" },
  { href: "/account", label: "Account" },
  { href: "/settings", label: "Settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const player = useGameStore((s) => s.player);
  const progress = player ? xpProgressInLevel(player.xp) : null;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-stadium-night/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/dashboard" className="font-display text-2xl tracking-wide text-gold-400">
            Soccer XP Academy
          </Link>
          {player && progress && (
            <div className="hidden items-center gap-4 md:flex">
              <div className="text-right text-xs text-white/60">
                <div className="font-semibold text-white">
                  Lv {player.level} · OVR {player.overallRating}
                </div>
                <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-gold-600 to-gold-400"
                    initial={false}
                    animate={{ width: `${progress.pct}%` }}
                    transition={{ duration: 0.2 }}
                  />
                </div>
              </div>
              <div className="stat-pill">🪙 {player.coins}</div>
              <div className="stat-pill">✨ {player.xp} XP</div>
            </div>
          )}
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm transition ${
                  active
                    ? "bg-gold-500/20 text-gold-400"
                    : "text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
