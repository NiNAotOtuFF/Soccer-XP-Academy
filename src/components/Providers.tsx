"use client";

import { useEffect } from "react";
import { useGameStore } from "@/store/gameStore";
import { AuthProvider } from "@/components/AuthProvider";

export function Providers({ children }: { children: React.ReactNode }) {
  const hydrate = useGameStore((s) => s.hydrate);
  const hydrated = useGameStore((s) => s.hydrated);
  const resetDailyWeeklyIfNeeded = useGameStore((s) => s.resetDailyWeeklyIfNeeded);
  const settings = useGameStore((s) => s.settings);

  useEffect(() => {
    hydrate();
    resetDailyWeeklyIfNeeded();
  }, [hydrate, resetDailyWeeklyIfNeeded]);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.classList.remove("text-sm", "text-md", "text-lg");
    root.classList.add(`text-${settings.accessibility.textSize}`);
    root.classList.toggle("colorblind", settings.accessibility.colorblindMode);
    root.classList.toggle("reduced-motion", settings.accessibility.reducedMotion);
  }, [hydrated, settings.accessibility]);

  return <AuthProvider>{children}</AuthProvider>;
}
