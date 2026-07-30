"use client";

import Link from "next/link";
import { RequirePlayer } from "@/components/RequirePlayer";
import { PlayerCard } from "@/components/PlayerCard";
import { GlassCard, ProgressBar } from "@/components/ui";
import { useGameStore } from "@/store/gameStore";
import { useAuthStore } from "@/store/authStore";
import { xpProgressInLevel } from "@/lib/constants";
import { DAILY_CHALLENGES, WEEKLY_CHALLENGES } from "@/data/challenges";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  ResponsiveContainer,
} from "recharts";

export default function DashboardPage() {
  return (
    <RequirePlayer>
      <DashboardInner />
    </RequirePlayer>
  );
}

function DashboardInner() {
  const player = useGameStore((s) => s.player)!;
  const matchStats = useGameStore((s) => s.matchStats);
  const quizStats = useGameStore((s) => s.quizStats);
  const activity = useGameStore((s) => s.activity);
  const achievements = useGameStore((s) => s.achievements);
  const daily = useGameStore((s) => s.dailyChallenges);
  const weekly = useGameStore((s) => s.weeklyChallenges);
  const claim = useGameStore((s) => s.claimChallenge);
  const trainingBests = useGameStore((s) => s.trainingBests);
  const profile = useAuthStore((s) => s.profile);
  const xp = xpProgressInLevel(player.xp);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const radar = [
    { stat: "PAC", value: player.attributes.pace },
    { stat: "SHO", value: player.attributes.shooting },
    { stat: "PAS", value: player.attributes.passing },
    { stat: "DRI", value: player.attributes.dribbling },
    { stat: "DEF", value: player.attributes.defending },
    { stat: "PHY", value: player.attributes.physical },
  ];

  return (
    <div className="space-y-6">
      {!profile && (
        <GlassCard hover={false} className="border border-gold-500/20 bg-gold-500/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display text-xl text-gold-400">Play on other devices</p>
              <p className="text-sm text-white/60">
                You’re already in — optionally add Gmail, username & password to sync this save.
              </p>
            </div>
            <Link href="/account" className="btn-primary">
              Link Account
            </Link>
          </div>
        </GlassCard>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-white">Dashboard</h1>
          <p className="text-white/60">Welcome back, {player.name}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/match" className="btn-primary">
            Practice Match
          </Link>
          <Link href="/training" className="btn-secondary">
            Position Training
          </Link>
          <Link href="/quiz" className="btn-secondary">
            Quiz
          </Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <PlayerCard player={player} />
        <GlassCard className="lg:col-span-2" hover={false}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-white/50">Level {player.level}</p>
              <p className="font-display text-3xl text-gold-400">
                {xp.current} / {xp.needed} XP
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-white/50">Overall</p>
              <p className="font-display text-4xl">{player.overallRating}</p>
            </div>
          </div>
          <div className="mt-4">
            <ProgressBar value={xp.current} max={xp.needed} />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MiniStat label="Coins" value={player.coins} />
            <MiniStat label="Wins" value={matchStats.wins} />
            <MiniStat label="Goals" value={matchStats.goals} />
            <MiniStat
              label="Quiz Acc"
              value={`${
                quizStats.answered
                  ? Math.round((quizStats.correct / quizStats.answered) * 100)
                  : 0
              }%`}
            />
          </div>
        </GlassCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard hover={false}>
          <h2 className="font-display text-2xl text-gold-400">Daily Challenges</h2>
          <ul className="mt-4 space-y-3">
            {daily.slice(0, 4).map((c) => {
              const def = DAILY_CHALLENGES.find((d) => d.id === c.id)!;
              return (
                <li key={c.id} className="rounded-xl bg-black/20 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{def.title}</p>
                      <p className="text-xs text-white/50">{def.description}</p>
                    </div>
                    {c.completed && !c.claimed ? (
                      <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => claim(c.id)}>
                        Claim
                      </button>
                    ) : (
                      <span className="text-xs text-white/40">
                        {Math.min(c.progress, def.target)}/{def.target}
                      </span>
                    )}
                  </div>
                  <div className="mt-2">
                    <ProgressBar value={c.progress} max={def.target} color="green" />
                  </div>
                </li>
              );
            })}
          </ul>
        </GlassCard>

        <GlassCard hover={false}>
          <h2 className="font-display text-2xl text-gold-400">Weekly Challenges</h2>
          <ul className="mt-4 space-y-3">
            {weekly.slice(0, 4).map((c) => {
              const def = WEEKLY_CHALLENGES.find((d) => d.id === c.id)!;
              return (
                <li key={c.id} className="rounded-xl bg-black/20 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{def.title}</p>
                      <p className="text-xs text-white/50">{def.description}</p>
                    </div>
                    {c.completed && !c.claimed ? (
                      <button
                        className="btn-primary !px-3 !py-1.5 text-xs"
                        onClick={() => claim(c.id, true)}
                      >
                        Claim
                      </button>
                    ) : (
                      <span className="text-xs text-white/40">
                        {Math.min(c.progress, def.target)}/{def.target}
                      </span>
                    )}
                  </div>
                  <div className="mt-2">
                    <ProgressBar value={c.progress} max={def.target} />
                  </div>
                </li>
              );
            })}
          </ul>
        </GlassCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <GlassCard hover={false}>
          <h2 className="font-display text-2xl text-gold-400">Attributes</h2>
          <div className="mt-2 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar}>
                <PolarGrid stroke="rgba(255,255,255,0.15)" />
                <PolarAngleAxis dataKey="stat" tick={{ fill: "#ffc107", fontSize: 12 }} />
                <Radar dataKey="value" stroke="#ffc107" fill="#ffc107" fillOpacity={0.35} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard hover={false}>
          <h2 className="font-display text-2xl text-gold-400">Training Progress</h2>
          <p className="mt-2 text-3xl font-display">{trainingBests.length}</p>
          <p className="text-sm text-white/50">drills attempted</p>
          <p className="mt-4 text-sm text-white/60">
            Achievements unlocked: {unlockedCount}/{achievements.length}
          </p>
          <Link href="/achievements" className="btn-ghost mt-4 !px-0 text-gold-400">
            View achievements →
          </Link>
        </GlassCard>

        <GlassCard hover={false}>
          <h2 className="font-display text-2xl text-gold-400">Recent Activity</h2>
          <ul className="mt-4 max-h-56 space-y-2 overflow-y-auto text-sm">
            {activity.slice(0, 8).map((a) => (
              <li key={a.id} className="border-b border-white/5 pb-2 text-white/70">
                {a.message}
              </li>
            ))}
            {activity.length === 0 && (
              <li className="text-white/40">No activity yet — start training!</li>
            )}
          </ul>
        </GlassCard>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-black/25 p-3 text-center">
      <div className="text-xs text-white/50">{label}</div>
      <div className="font-display text-2xl text-white">{value}</div>
    </div>
  );
}
