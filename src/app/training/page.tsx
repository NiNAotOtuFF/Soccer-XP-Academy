"use client";

import { useMemo, useState, useEffect } from "react";
import { RequirePlayer } from "@/components/RequirePlayer";
import { GlassCard, ProgressBar } from "@/components/ui";
import { drillsForPosition } from "@/data/drills";
import { useGameStore } from "@/store/gameStore";
import type { DrillDef } from "@/lib/types";

export default function TrainingPage() {
  return (
    <RequirePlayer>
      <TrainingInner />
    </RequirePlayer>
  );
}

function TrainingInner() {
  const player = useGameStore((s) => s.player)!;
  const bests = useGameStore((s) => s.trainingBests);
  const drills = useMemo(() => drillsForPosition(player.position), [player.position]);
  const [active, setActive] = useState<DrillDef | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Position Training</h1>
        <p className="text-white/60">
          {player.position} drills — instructions, timer, accuracy, stars & XP.
        </p>
      </div>

      {active ? (
        <DrillRunner drill={active} onClose={() => setActive(null)} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {drills.map((d) => {
            const best = bests.find((b) => b.drillId === d.id);
            return (
              <GlassCard key={d.id}>
                <h3 className="font-display text-2xl text-gold-400">{d.name}</h3>
                <p className="mt-1 text-sm text-white/60">{d.description}</p>
                <p className="mt-3 text-xs text-white/40">
                  {d.durationSec}s · +{d.xpReward} XP
                  {best ? ` · Best ${best.bestScore} (${best.bestStars}★)` : ""}
                </p>
                <button className="btn-primary mt-4 w-full" onClick={() => setActive(d)}>
                  Start Drill
                </button>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DrillRunner({ drill, onClose }: { drill: DrillDef; onClose: () => void }) {
  const recordTraining = useGameStore((s) => s.recordTraining);
  const addXp = useGameStore((s) => s.addXp);
  const updateAttributes = useGameStore((s) => s.updateAttributes);
  const [timeLeft, setTimeLeft] = useState(drill.durationSec);
  const [hits, setHits] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [running, setRunning] = useState(true);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!running || done) return;
    if (timeLeft <= 0) {
      finish();
      return;
    }
    const t = setTimeout(() => setTimeLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, running, done]);

  const accuracy = attempts === 0 ? 0 : Math.round((hits / attempts) * 100);
  const stars = accuracy >= 80 ? 3 : accuracy >= 55 ? 2 : accuracy >= 30 ? 1 : 0;

  function finish() {
    setRunning(false);
    setDone(true);
    const score = hits * 10 + accuracy;
    recordTraining(drill.id, score, stars, Math.ceil(drill.durationSec / 60) || 1);
    addXp(drill.xpReward + stars * 10, drill.name);
    updateAttributes(drill.attributeBoosts);
  }

  function tap(success: boolean) {
    if (!running || done) return;
    setAttempts((a) => a + 1);
    if (success) setHits((h) => h + 1);
  }

  return (
    <GlassCard hover={false} className="max-w-2xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl text-gold-400">{drill.name}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-white/70">
            {drill.instructions.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
        <div className="text-right">
          <div className="font-display text-4xl">{timeLeft}s</div>
          <div className="text-xs text-white/50">Timer</div>
        </div>
      </div>

      {!done ? (
        <div className="mt-8 space-y-4">
          <p className="text-center text-sm text-white/60">
            Click Perfect when the pulse is in the green zone. Miss = error.
          </p>
          <ReactionTarget onResult={tap} />
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="font-display text-2xl">{hits}</div>
              <div className="text-xs text-white/40">Hits</div>
            </div>
            <div>
              <div className="font-display text-2xl">{accuracy}%</div>
              <div className="text-xs text-white/40">Accuracy</div>
            </div>
            <div>
              <div className="font-display text-2xl">{stars}★</div>
              <div className="text-xs text-white/40">Stars</div>
            </div>
          </div>
          <ProgressBar value={drill.durationSec - timeLeft} max={drill.durationSec} />
          <button className="btn-secondary w-full" onClick={finish}>
            Finish Early
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-4 text-center">
          <p className="font-display text-4xl text-gold-400">{stars}★</p>
          <p>
            Score {hits * 10 + accuracy} · Accuracy {accuracy}% · +
            {drill.xpReward + stars * 10} XP
          </p>
          <div className="flex justify-center gap-3">
            <button className="btn-secondary" onClick={onClose}>
              Back
            </button>
            <button
              className="btn-primary"
              onClick={() => {
                setTimeLeft(drill.durationSec);
                setHits(0);
                setAttempts(0);
                setDone(false);
                setRunning(true);
              }}
            >
              Replay
            </button>
          </div>
        </div>
      )}
    </GlassCard>
  );
}

function ReactionTarget({ onResult }: { onResult: (ok: boolean) => void }) {
  const [pos, setPos] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setPos((p) => (p + 4) % 100), 40);
    return () => clearInterval(id);
  }, []);
  const inZone = pos > 42 && pos < 58;
  return (
    <div className="relative mx-auto h-10 w-full max-w-md overflow-hidden rounded-full bg-white/10">
      <div className="absolute inset-y-0 left-[42%] right-[42%] bg-emerald-500/40" />
      <div
        className="absolute top-1 h-8 w-8 -translate-x-1/2 rounded-full bg-gold-400 shadow-gold"
        style={{ left: `${pos}%` }}
      />
      <button
        type="button"
        className="absolute inset-0"
        onClick={() => onResult(inZone)}
        aria-label="Tap when in zone"
      />
    </div>
  );
}
