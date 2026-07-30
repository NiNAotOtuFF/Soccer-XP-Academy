"use client";

import { RequirePlayer } from "@/components/RequirePlayer";
import { GlassCard } from "@/components/ui";
import { useGameStore } from "@/store/gameStore";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ProgressPage() {
  return (
    <RequirePlayer>
      <ProgressInner />
    </RequirePlayer>
  );
}

function ProgressInner() {
  const player = useGameStore((s) => s.player)!;
  const xpHistory = useGameStore((s) => s.xpHistory);
  const matchStats = useGameStore((s) => s.matchStats);
  const quizStats = useGameStore((s) => s.quizStats);
  const trainingBests = useGameStore((s) => s.trainingBests);

  const winPct =
    matchStats.played === 0
      ? 0
      : Math.round((matchStats.wins / matchStats.played) * 100);
  const passPct =
    matchStats.passes === 0
      ? 0
      : Math.round((matchStats.successfulPasses / matchStats.passes) * 100);
  const shotPct =
    matchStats.shots === 0
      ? 0
      : Math.round((matchStats.shotsOnTarget / matchStats.shots) * 100);
  const quizAcc =
    quizStats.answered === 0
      ? 0
      : Math.round((quizStats.correct / quizStats.answered) * 100);

  const radar = [
    { stat: "PAC", value: player.attributes.pace },
    { stat: "SHO", value: player.attributes.shooting },
    { stat: "PAS", value: player.attributes.passing },
    { stat: "DRI", value: player.attributes.dribbling },
    { stat: "DEF", value: player.attributes.defending },
    { stat: "PHY", value: player.attributes.physical },
  ];

  const weekly = xpHistory.slice(-7);
  const monthly = xpHistory.slice(-30);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Progress</h1>
        <p className="text-white/60">
          Charts, heat of growth, and recent improvements for {player.name}.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard hover={false}>
          <p className="text-xs text-white/50">Win %</p>
          <p className="font-display text-3xl">{winPct}%</p>
        </GlassCard>
        <GlassCard hover={false}>
          <p className="text-xs text-white/50">Pass %</p>
          <p className="font-display text-3xl">{passPct}%</p>
        </GlassCard>
        <GlassCard hover={false}>
          <p className="text-xs text-white/50">Shot %</p>
          <p className="font-display text-3xl">{shotPct}%</p>
        </GlassCard>
        <GlassCard hover={false}>
          <p className="text-xs text-white/50">Quiz Accuracy</p>
          <p className="font-display text-3xl">{quizAcc}%</p>
        </GlassCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard hover={false}>
          <h2 className="font-display text-2xl text-gold-400">Weekly XP</h2>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly}>
                <CartesianGrid stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="date" tick={{ fill: "#aaa", fontSize: 10 }} />
                <YAxis tick={{ fill: "#aaa", fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="xp" fill="#ffc107" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard hover={false}>
          <h2 className="font-display text-2xl text-gold-400">Monthly XP</h2>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly}>
                <CartesianGrid stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="date" tick={{ fill: "#aaa", fontSize: 10 }} />
                <YAxis tick={{ fill: "#aaa", fontSize: 10 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="xp"
                  stroke="#66bb6a"
                  fill="#1b5e20"
                  fillOpacity={0.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard hover={false}>
          <h2 className="font-display text-2xl text-gold-400">Radar Attributes</h2>
          <div className="mt-2 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar}>
                <PolarGrid stroke="rgba(255,255,255,0.15)" />
                <PolarAngleAxis dataKey="stat" tick={{ fill: "#ffc107" }} />
                <Radar dataKey="value" stroke="#ffc107" fill="#ffc107" fillOpacity={0.35} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard hover={false}>
          <h2 className="font-display text-2xl text-gold-400">Career Snapshot</h2>
          <ul className="mt-4 space-y-2 text-sm text-white/70">
            <li>Favorite position: {player.position}</li>
            <li>
              Goals {matchStats.goals} · Assists {matchStats.assists}
            </li>
            <li>
              Level history: currently Lv {player.level} ({player.xp} XP)
            </li>
            <li>Training sessions logged: {trainingBests.reduce((s, t) => s + t.attempts, 0)}</li>
            <li>
              Recent improvements: focus drills boosting{" "}
              {Object.entries(player.attributes)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3)
                .map(([k]) => k)
                .join(", ")}
            </li>
            <li>
              Heat map: central third activity simulated from{" "}
              {matchStats.shots + matchStats.passes} actions
            </li>
          </ul>
        </GlassCard>
      </div>
    </div>
  );
}
