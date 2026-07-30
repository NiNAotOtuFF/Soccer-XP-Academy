"use client";

import { useEffect, useRef } from "react";
import { useAuthStore } from "@/store/authStore";
import { useGameStore } from "@/store/gameStore";

/** Watches Firebase auth + pushes cloud saves while signed in */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const init = useAuthStore((s) => s.init);
  const profile = useAuthStore((s) => s.profile);
  const syncNow = useAuthStore((s) => s.syncNow);
  const xp = useGameStore((s) => s.player?.xp);
  const level = useGameStore((s) => s.player?.level);
  const coins = useGameStore((s) => s.player?.coins);
  const goals = useGameStore((s) => s.matchStats.goals);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const unsub = init();
    return () => unsub();
  }, [init]);

  // Debounced cloud sync — keep rare so gameplay stays smooth
  useEffect(() => {
    if (!profile || xp == null) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void syncNow();
    }, 10000);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [profile, xp, level, coins, goals, syncNow]);

  return <>{children}</>;
}
