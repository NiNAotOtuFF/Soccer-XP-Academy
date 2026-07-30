"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useGameStore } from "@/store/gameStore";
import { AppShell } from "@/components/AppShell";

/**
 * Existing local players (already playing) pass through.
 * Brand-new browsers with no player go to /account to sign up / log in.
 */
export function RequirePlayer({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const player = useGameStore((s) => s.player);
  const hydrated = useGameStore((s) => s.hydrated);

  useEffect(() => {
    if (hydrated && !player) router.replace("/account");
  }, [hydrated, player, router]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-2 border-gold-500 border-t-transparent" />
          <p className="mt-4 text-white/60">Loading Academy...</p>
        </div>
      </div>
    );
  }

  if (!player) return null;

  return <AppShell>{children}</AppShell>;
}
