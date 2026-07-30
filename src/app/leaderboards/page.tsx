"use client";

import { useEffect, useMemo, useState } from "react";
import { RequirePlayer } from "@/components/RequirePlayer";
import { GlassCard } from "@/components/ui";
import { fetchLeaderboard } from "@/lib/auth";
import { useGameStore } from "@/store/gameStore";
import { useAuthStore } from "@/store/authStore";

type Row = {
  uid?: string;
  name: string;
  username?: string;
  level: number;
  xp: number;
  goals: number;
  assists: number;
  pass: number;
  streak: number;
  quiz: number;
  isYou?: boolean;
};

export default function LeaderboardsPage() {
  return (
    <RequirePlayer>
      <LeaderboardsInner />
    </RequirePlayer>
  );
}

function LeaderboardsInner() {
  const player = useGameStore((s) => s.player)!;
  const matchStats = useGameStore((s) => s.matchStats);
  const quizStats = useGameStore((s) => s.quizStats);
  const profile = useAuthStore((s) => s.profile);
  const [remote, setRemote] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const you: Row = useMemo(
    () => ({
      name: player.name,
      username: player.username || profile?.username,
      level: player.level,
      xp: player.xp,
      goals: matchStats.goals,
      assists: matchStats.assists,
      pass:
        matchStats.passes === 0
          ? 0
          : Math.round((matchStats.successfulPasses / matchStats.passes) * 100),
      streak: matchStats.bestWinStreak,
      quiz:
        quizStats.answered === 0
          ? 0
          : Math.round((quizStats.correct / quizStats.answered) * 100),
      isYou: true,
      uid: player.authUid || profile?.uid,
    }),
    [player, matchStats, quizStats, profile]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await fetchLeaderboard();
        if (!cancelled) setRemote(rows);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const boards = [
    { title: "Highest Level", key: "level" as const },
    { title: "Most XP", key: "xp" as const },
    { title: "Most Goals", key: "goals" as const },
    { title: "Most Assists", key: "assists" as const },
    { title: "Best Passing %", key: "pass" as const },
    { title: "Longest Win Streak", key: "streak" as const },
    { title: "Quiz Champion", key: "quiz" as const },
  ];

  const mergeRows = (key: keyof Row) => {
    const map = new Map<string, Row>();
    for (const r of remote) {
      const id = r.uid || r.username || r.name;
      map.set(id, r);
    }
    const youId = you.uid || you.username || `local-${you.name}`;
    map.set(youId, { ...you, isYou: true });
    return [...map.values()].sort((a, b) => Number(b[key] || 0) - Number(a[key] || 0));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Leaderboards</h1>
        <p className="text-white/60">
          Real accounts only
          {loading ? " — loading…" : " — linked players on this server."}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {boards.map((b) => {
          const rows = mergeRows(b.key);
          return (
            <GlassCard key={b.title} hover={false}>
              <h2 className="font-display text-2xl text-gold-400">{b.title}</h2>
              <ol className="mt-4 space-y-2">
                {rows.slice(0, 8).map((r, i) => (
                  <li
                    key={(r.uid || r.username || r.name) + String(b.key)}
                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                      r.isYou ? "bg-gold-500/15 text-gold-400" : "bg-black/20"
                    }`}
                  >
                    <span>
                      #{i + 1} {r.username ? `@${r.username}` : r.name}
                      {r.isYou ? " (You)" : ""}
                    </span>
                    <span className="font-semibold">{r[b.key] as number}</span>
                  </li>
                ))}
                {rows.length === 0 && (
                  <li className="rounded-lg bg-black/20 px-3 py-2 text-sm text-white/50">
                    No accounts yet — link yours on the Account page.
                  </li>
                )}
              </ol>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
