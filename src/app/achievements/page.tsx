"use client";

import { RequirePlayer } from "@/components/RequirePlayer";
import { GlassCard, ProgressBar } from "@/components/ui";
import { ACHIEVEMENTS } from "@/data/achievements";
import { useGameStore } from "@/store/gameStore";

export default function AchievementsPage() {
  return (
    <RequirePlayer>
      <AchievementsInner />
    </RequirePlayer>
  );
}

function AchievementsInner() {
  const progress = useGameStore((s) => s.achievements);
  const unlocked = progress.filter((p) => p.unlocked).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Achievements</h1>
        <p className="text-white/60">
          {unlocked}/{ACHIEVEMENTS.length} unlocked
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const p = progress.find((x) => x.id === a.id);
          const pct = Math.min(a.target, p?.progress ?? 0);
          return (
            <GlassCard
              key={a.id}
              className={p?.unlocked ? "border-gold-500/40" : "opacity-80"}
              hover={false}
            >
              <div className="flex items-start gap-3">
                <span className="text-3xl">{a.badge}</span>
                <div className="flex-1">
                  <h3 className="font-display text-xl text-gold-400">{a.name}</h3>
                  <p className="text-sm text-white/60">{a.description}</p>
                  <p className="mt-1 text-xs text-white/40">
                    +{a.xpReward} XP · +{a.coinReward} coins
                  </p>
                  <div className="mt-2">
                    <ProgressBar value={pct} max={a.target} />
                    <p className="mt-1 text-[10px] text-white/40">
                      {pct}/{a.target}
                      {p?.unlocked ? " · Unlocked" : ""}
                    </p>
                  </div>
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
