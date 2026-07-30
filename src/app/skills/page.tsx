"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { RequirePlayer } from "@/components/RequirePlayer";
import { GlassCard } from "@/components/ui";
import { SKILL_CHALLENGES } from "@/data/challenges";
import { useGameStore } from "@/store/gameStore";

const PassingAccuracyGame = dynamic(
  () =>
    import("@/components/skills/PassingAccuracyGame").then(
      (m) => m.PassingAccuracyGame
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-white/50">
        Loading 3D challenge...
      </div>
    ),
  }
);

const MovingTargetsGame = dynamic(
  () =>
    import("@/components/skills/MovingTargetsGame").then((m) => m.MovingTargetsGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-white/50">
        Loading 3D challenge...
      </div>
    ),
  }
);

const DribbleConesGame = dynamic(
  () =>
    import("@/components/skills/DribbleConesGame").then((m) => m.DribbleConesGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-white/50">
        Loading 3D challenge...
      </div>
    ),
  }
);

const ReactionLightsGame = dynamic(
  () =>
    import("@/components/skills/ReactionLightsGame").then((m) => m.ReactionLightsGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-white/50">
        Loading reaction lights...
      </div>
    ),
  }
);

const PenaltyKicksGame = dynamic(
  () =>
    import("@/components/skills/PenaltyKicksGame").then((m) => m.PenaltyKicksGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-white/50">
        Loading penalty kicks...
      </div>
    ),
  }
);

const FreeKickGame = dynamic(
  () => import("@/components/skills/FreeKickGame").then((m) => m.FreeKickGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-white/50">
        Loading free kicks...
      </div>
    ),
  }
);

const TacklingGame = dynamic(
  () => import("@/components/skills/TacklingGame").then((m) => m.TacklingGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-white/50">
        Loading tackling...
      </div>
    ),
  }
);

const VolleyGame = dynamic(
  () => import("@/components/skills/VolleyGame").then((m) => m.VolleyGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-white/50">
        Loading volleys...
      </div>
    ),
  }
);

export default function SkillsPage() {
  return (
    <RequirePlayer>
      <SkillsInner />
    </RequirePlayer>
  );
}

function SkillsInner() {
  const record = useGameStore((s) => s.recordSkillChallenge);
  const [active, setActive] = useState<(typeof SKILL_CHALLENGES)[number] | null>(null);
  const [score, setScore] = useState(0);
  const [playing, setPlaying] = useState(false);

  const play = (c: (typeof SKILL_CHALLENGES)[number]) => {
    setActive(c);
    setScore(0);
    setPlaying(true);
  };

  const tap = () => {
    if (!playing || !active) return;
    const gain = Math.floor(Math.random() * 12) + 3;
    setScore((s) => Math.min(100, s + gain));
  };

  const finish = () => {
    if (!active) return;
    setPlaying(false);
    record(active.id, score, active.xp + Math.floor(score / 5));
  };

  if (active?.id === "pass-accuracy" && playing) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-4xl">Skill Challenges</h1>
          <p className="text-white/60">Passing Accuracy — 3D</p>
        </div>
        <PassingAccuracyGame onExit={() => { setActive(null); setPlaying(false); }} />
      </div>
    );
  }

  if (active?.id === "moving-targets" && playing) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-4xl">Skill Challenges</h1>
          <p className="text-white/60">Moving Targets — 3D</p>
        </div>
        <MovingTargetsGame onExit={() => { setActive(null); setPlaying(false); }} />
      </div>
    );
  }

  if (active?.id === "dribble-cones" && playing) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-4xl">Skill Challenges</h1>
          <p className="text-white/60">Dribble Cones — 3D</p>
        </div>
        <DribbleConesGame onExit={() => { setActive(null); setPlaying(false); }} />
      </div>
    );
  }

  if (active?.id === "reaction-lights" && playing) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-4xl">Skill Challenges</h1>
          <p className="text-white/60">Reaction Lights</p>
        </div>
        <ReactionLightsGame onExit={() => { setActive(null); setPlaying(false); }} />
      </div>
    );
  }

  if (active?.id === "penalty-kicks" && playing) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-4xl">Skill Challenges</h1>
          <p className="text-white/60">Penalty Kicks</p>
        </div>
        <PenaltyKicksGame onExit={() => { setActive(null); setPlaying(false); }} />
      </div>
    );
  }

  if (active?.id === "free-kick" && playing) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-4xl">Skill Challenges</h1>
          <p className="text-white/60">Free Kick Challenge</p>
        </div>
        <FreeKickGame onExit={() => { setActive(null); setPlaying(false); }} />
      </div>
    );
  }

  if (active?.id === "tackling" && playing) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-4xl">Skill Challenges</h1>
          <p className="text-white/60">Tackling</p>
        </div>
        <TacklingGame onExit={() => { setActive(null); setPlaying(false); }} />
      </div>
    );
  }

  if (active?.id === "volley" && playing) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-4xl">Skill Challenges</h1>
          <p className="text-white/60">Volley Challenge</p>
        </div>
        <VolleyGame onExit={() => { setActive(null); setPlaying(false); }} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Skill Challenges</h1>
        <p className="text-white/60">Mini-games that award XP and sharpen technique.</p>
      </div>

      {active && playing ? (
        <GlassCard hover={false} className="max-w-lg text-center">
          <h2 className="font-display text-3xl text-gold-400">{active.name}</h2>
          <p className="mt-2 text-sm text-white/60">{active.description}</p>
          <p className="mt-8 font-display text-6xl">{score}</p>
          <p className="text-xs text-white/40">Tap rapidly to build score</p>
          <button className="btn-primary mt-6 w-full py-8 text-xl" onClick={tap}>
            Execute Skill
          </button>
          <button className="btn-secondary mt-3 w-full" onClick={finish}>
            Submit Score
          </button>
        </GlassCard>
      ) : active && !playing ? (
        <GlassCard hover={false} className="max-w-lg text-center">
          <p className="font-display text-4xl text-gold-400">{score}</p>
          <p className="mt-2">Challenge complete — XP awarded.</p>
          <button className="btn-primary mt-6" onClick={() => setActive(null)}>
            Back to list
          </button>
        </GlassCard>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SKILL_CHALLENGES.map((c) => (
            <GlassCard key={c.id}>
              <div className="text-3xl">{c.icon}</div>
              <h3 className="mt-2 font-display text-2xl">{c.name}</h3>
              <p className="mt-1 text-sm text-white/60">{c.description}</p>
              <p className="mt-2 text-xs text-gold-400">
                {c.id === "pass-accuracy" || c.id === "moving-targets"
                  ? "3D · 5 chances · +30 / −10 XP"
                  : c.id === "dribble-cones"
                    ? "3D · Weave + shoot · +20 / +30 / −10 XP"
                    : c.id === "reaction-lights"
                      ? "5 rounds · up to +500 / −30 XP"
                      : c.id === "penalty-kicks"
                        ? "3D · 5 kicks · +50 / −10 XP"
                        : c.id === "free-kick"
                          ? "3D · Draw shot · +40 / −15 XP"
                          : c.id === "tackling"
                            ? "3D · WASD + F · +50 / −10 XP"
                            : c.id === "volley"
                              ? "3D · Drop + power · +50 / −10 XP"
                              : `+${c.xp} XP base`}
              </p>
              <button className="btn-primary mt-4 w-full" onClick={() => play(c)}>
                Play
              </button>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
