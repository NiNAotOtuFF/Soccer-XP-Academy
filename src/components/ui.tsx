"use client";

import { motion } from "framer-motion";

export function GlassCard({
  children,
  className = "",
  hover = true,
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div
      className={`glass rounded-2xl p-5 ${hover ? "transition hover:-translate-y-0.5" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

export function ProgressBar({
  value,
  max,
  color = "gold",
}: {
  value: number;
  max: number;
  color?: "gold" | "green" | "blue";
}) {
  const pct = Math.min(100, max === 0 ? 0 : (value / max) * 100);
  const colors = {
    gold: "from-gold-600 to-gold-400",
    green: "from-pitch-400 to-emerald-300",
    blue: "from-sky-600 to-sky-400",
  };
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className={`h-full rounded-full bg-gradient-to-r ${colors[color]} transition-[width] duration-500`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function XpPopup({ amount }: { amount: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: -20 }}
      exit={{ opacity: 0 }}
      className="pointer-events-none fixed bottom-24 right-8 z-50 rounded-full bg-gold-500 px-4 py-2 font-display text-lg text-pitch-950 shadow-gold"
    >
      +{amount} XP
    </motion.div>
  );
}
