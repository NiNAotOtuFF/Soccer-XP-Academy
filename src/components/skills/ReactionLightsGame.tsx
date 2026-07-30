"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useGameStore } from "@/store/gameStore";
import { GlassCard } from "@/components/ui";

const CHANCES = 5;
const FALSE_START_XP = -30;

type LightColor = "red" | "green";
type Phase = "waiting" | "result" | "done";

function xpForReaction(seconds: number): number {
  if (seconds < 0.05) return 500;
  if (seconds < 0.1) return 200;
  if (seconds < 0.2) return 100;
  if (seconds < 0.3) return 50;
  return 10;
}

function randomPos() {
  return {
    left: 12 + Math.random() * 76,
    top: 14 + Math.random() * 72,
  };
}

function randomDelayMs() {
  return 800 + Math.random() * 3200;
}

export function ReactionLightsGame({ onExit }: { onExit: () => void }) {
  const addXp = useGameStore((s) => s.addXp);
  const recordSkillChallenge = useGameStore((s) => s.recordSkillChallenge);

  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>("waiting");
  const [color, setColor] = useState<LightColor>("red");
  const [pos, setPos] = useState(randomPos);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [netXp, setNetXp] = useState(0);
  const [falseStarts, setFalseStarts] = useState(0);

  const phaseRef = useRef<Phase>("waiting");
  const colorRef = useRef<LightColor>("red");
  const greenAtRef = useRef(0);
  const finishedRef = useRef(false);
  const makesRef = useRef(0);
  const greenTimerRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (greenTimerRef.current != null) {
      window.clearTimeout(greenTimerRef.current);
      greenTimerRef.current = null;
    }
    if (nextTimerRef.current != null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
  }, []);

  const startRound = useCallback(() => {
    if (finishedRef.current) return;
    clearTimers();
    phaseRef.current = "waiting";
    colorRef.current = "red";
    setPhase("waiting");
    setColor("red");
    setPos(randomPos());
    setFeedback(null);
    setLastMs(null);

    greenTimerRef.current = window.setTimeout(() => {
      if (phaseRef.current !== "waiting" || finishedRef.current) return;
      colorRef.current = "green";
      setColor("green");
      greenAtRef.current = performance.now();
    }, randomDelayMs());
  }, [clearTimers]);

  useEffect(() => {
    startRound();
    return () => clearTimers();
  }, [startRound, clearTimers]);

  const finishRound = useCallback(
    (xp: number, message: string, reactionMs: number | null, make: boolean) => {
      if (phaseRef.current === "result" || phaseRef.current === "done") return;
      clearTimers();
      phaseRef.current = "result";
      setPhase("result");

      addXp(xp, message);
      setNetXp((n) => n + xp);
      setFeedback(
        xp >= 0
          ? `${message}${reactionMs != null ? ` · ${(reactionMs / 1000).toFixed(3)}s` : ""} · +${xp} XP`
          : `${message} · ${xp} XP`
      );
      if (reactionMs != null) setLastMs(reactionMs);
      if (make) makesRef.current += 1;
      if (xp < 0) setFalseStarts((f) => f + 1);

      nextTimerRef.current = window.setTimeout(() => {
        setAttempt((prev) => {
          const next = prev + 1;
          setFeedback(null);
          if (next >= CHANCES) {
            finishedRef.current = true;
            phaseRef.current = "done";
            setPhase("done");
            recordSkillChallenge("reaction-lights", makesRef.current * 20, 0);
          } else {
            startRound();
          }
          return next;
        });
      }, 1200);
    },
    [addXp, clearTimers, recordSkillChallenge, startRound]
  );

  const onHit = useCallback(() => {
    if (finishedRef.current) return;
    if (phaseRef.current !== "waiting") return;

    if (colorRef.current === "red") {
      finishRound(FALSE_START_XP, "False start — red!", null, false);
      return;
    }

    const ms = performance.now() - greenAtRef.current;
    const sec = ms / 1000;
    const xp = xpForReaction(sec);
    finishRound(xp, "MAKE", ms, true);
  }, [finishRound]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        onHit();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onHit]);

  return (
    <div className="space-y-4">
      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="font-display text-2xl text-gold-400">Reaction Lights</h2>
            <p className="text-xs text-white/50">
              Wait for green, then hit fast. Hitting red costs XP.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="stat-pill">
              Round {Math.min(attempt + 1, CHANCES)}/{CHANCES}
            </span>
            <span className="stat-pill">
              Last {lastMs != null ? `${(lastMs / 1000).toFixed(3)}s` : "—"}
            </span>
            <span className="stat-pill">False {falseStarts}</span>
            <span className="stat-pill">XP {netXp >= 0 ? `+${netXp}` : netXp}</span>
          </div>
        </div>

        <div
          className="relative h-[420px] w-full select-none bg-pitch-950"
          onPointerDown={(e) => {
            // Only count a hit if they click the light itself
            if ((e.target as HTMLElement).dataset.light === "1") onHit();
          }}
        >
          {phase !== "done" && (
            <button
              type="button"
              data-light="1"
              aria-label={color === "green" ? "Green light — hit now" : "Red light — wait"}
              className="absolute h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white/25 shadow-[0_0_40px_rgba(0,0,0,0.45)] transition-colors"
              style={{
                left: `${pos.left}%`,
                top: `${pos.top}%`,
                background:
                  color === "green"
                    ? "radial-gradient(circle at 35% 30%, #86efac, #16a34a 55%, #14532d)"
                    : "radial-gradient(circle at 35% 30%, #fca5a5, #dc2626 55%, #7f1d1d)",
                boxShadow:
                  color === "green"
                    ? "0 0 36px rgba(34,197,94,0.75)"
                    : "0 0 28px rgba(220,38,38,0.55)",
              }}
            />
          )}

          {feedback && (
            <div
              className={`pointer-events-none absolute inset-x-0 top-6 text-center font-display text-3xl ${
                feedback.startsWith("MAKE") ? "text-gold-400" : "text-red-400"
              }`}
            >
              {feedback}
            </div>
          )}

          {phase === "waiting" && color === "red" && (
            <p className="pointer-events-none absolute bottom-4 left-0 right-0 text-center text-sm text-white/50">
              Wait for green… then click the light or press Space
            </p>
          )}
          {phase === "waiting" && color === "green" && (
            <p className="pointer-events-none absolute bottom-4 left-0 right-0 text-center text-sm text-emerald-300/80">
              GO — hit now!
            </p>
          )}
        </div>
      </GlassCard>

      <div className="flex flex-wrap gap-3">
        {phase === "done" && (
          <button type="button" className="btn-primary" onClick={onExit}>
            Back to Skills ({netXp >= 0 ? `+${netXp}` : netXp} XP)
          </button>
        )}
        {phase !== "done" && (
          <button type="button" className="btn-secondary" onClick={onExit}>
            Quit ({netXp >= 0 ? `+${netXp}` : netXp} XP)
          </button>
        )}
      </div>

      <div className="text-xs text-white/40">
        &lt;0.050s = 500 XP · &lt;0.1s = 200 · &lt;0.2s = 100 · &lt;0.3s = 50 · slower = 10 · red = −30
      </div>
    </div>
  );
}
