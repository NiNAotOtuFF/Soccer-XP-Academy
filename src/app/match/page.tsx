"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RequirePlayer } from "@/components/RequirePlayer";
import { GlassCard } from "@/components/ui";
import { PenaltyShootout } from "@/components/match/PenaltyShootout";
import { useGameStore } from "@/store/gameStore";
import { MATCH_REWARDS } from "@/lib/constants";
import type { MatchResultPayload } from "@/game/PracticeMatch";

export default function MatchPage() {
  return (
    <RequirePlayer>
      <MatchInner />
    </RequirePlayer>
  );
}

function MatchInner() {
  const settings = useGameStore((s) => s.settings);
  const recordMatch = useGameStore((s) => s.recordMatch);
  const containerRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [result, setResult] = useState<MatchResultPayload | null>(null);
  const [shootoutBase, setShootoutBase] = useState<MatchResultPayload | null>(null);
  const destroyRef = useRef<(() => void) | null>(null);

  const difficultyMap: Record<string, number> = {
    Amateur: 0.7,
    "Semi-Pro": 1,
    Professional: 1.3,
    "World Class": 1.6,
    Legendary: 2,
  };

  useEffect(() => {
    return () => {
      destroyRef.current?.();
    };
  }, []);

  const finalize = (r: MatchResultPayload) => {
    setResult(r);
    setShootoutBase(null);
    setPlaying(false);
    recordMatch(r);
  };

  const start = async () => {
    if (!containerRef.current) return;
    setResult(null);
    setShootoutBase(null);
    setPlaying(true);
    destroyRef.current?.();
    containerRef.current.innerHTML = "";
    const { createPracticeMatchGame } = await import("@/game/PracticeMatch");
    const handle = await createPracticeMatchGame(
      containerRef.current,
      (r) => {
        destroyRef.current?.();
        destroyRef.current = null;
        if (r.outcome === "draw") {
          setPlaying(false);
          setShootoutBase(r);
        } else {
          finalize(r);
        }
      },
      {
        difficulty: difficultyMap[settings.matchDifficulty] ?? 1,
        night: settings.timeOfDay === "Night",
        weather: settings.weather,
      }
    );
    destroyRef.current = handle.destroy;
  };

  const onPensComplete = (pens: { home: number; away: number }) => {
    if (!shootoutBase) return;
    const won = pens.home > pens.away;
    const outcome = won ? "win" : "loss";
    // Swap draw XP for win/loss XP
    let xp = shootoutBase.xpEarned - MATCH_REWARDS.draw + MATCH_REWARDS[outcome];
    const motm = shootoutBase.motm || won;
    if (motm && !shootoutBase.motm) xp += MATCH_REWARDS.motm;
    finalize({
      ...shootoutBase,
      outcome,
      motm,
      xpEarned: xp,
      penalties: pens,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Practice Match</h1>
          <p className="text-white/60">
            5v5 top-down · {settings.matchDifficulty} · {settings.weather} ·{" "}
            {settings.timeOfDay}
          </p>
        </div>
        {!playing && !shootoutBase && (
          <button className="btn-primary" onClick={start}>
            {result ? "Play Again" : "Kick Off"}
          </button>
        )}
      </div>

      {shootoutBase ? (
        <PenaltyShootout onComplete={onPensComplete} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/25 p-2 md:p-4">
          <div
            ref={containerRef}
            className="mx-auto aspect-video w-full max-w-[960px] overflow-hidden rounded-xl bg-pitch-950"
          />
          {!playing && !result && (
            <div className="p-6 text-center text-sm text-white/60">
              <p className="font-display text-2xl text-gold-400">Controls</p>
              <p className="mt-2">
                WASD move · Shift sprint · LMB shoot · RMB pass · Q through · E cross · Tab
                switch · F/Ctrl tackle · Esc pause
              </p>
              <p className="mt-2 text-xs text-white/40">
                Match runs on a compressed clock (~90s). Draws go to a penalty shootout.
              </p>
            </div>
          )}
        </div>
      )}

      {result && (
        <GlassCard hover={false}>
          <h2 className="font-display text-3xl text-gold-400">
            {result.outcome.toUpperCase()} {result.homeScore}-{result.awayScore}
            {result.penalties
              ? ` (${result.penalties.home}-${result.penalties.away} pens)`
              : ""}
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="XP" value={result.xpEarned} />
            <Stat label="Goals" value={result.goals} />
            <Stat label="Passes" value={result.successfulPasses} />
            <Stat label="Tackles" value={result.tackles} />
          </div>
          {result.motm && <p className="mt-3 text-gold-400">⭐ Man of the Match</p>}
          {result.cleanSheet && <p className="text-emerald-300">🧤 Clean Sheet</p>}
          <Link href="/dashboard" className="btn-secondary mt-4 inline-flex">
            Back to Dashboard
          </Link>
        </GlassCard>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-black/25 p-3 text-center">
      <div className="text-xs text-white/50">{label}</div>
      <div className="font-display text-2xl">{value}</div>
    </div>
  );
}
