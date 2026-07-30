"use client";

import { useMemo, useState } from "react";
import { GlassCard } from "@/components/ui";
import { getPositionQuizzes, pickRandomQuestions } from "@/data/quizzes";
import { useGameStore } from "@/store/gameStore";
import type { QuizDifficulty, QuizQuestion } from "@/lib/types";

export function QuizSession({
  tactical,
  title,
}: {
  tactical: boolean;
  title: string;
}) {
  const player = useGameStore((s) => s.player)!;
  const quizStats = useGameStore((s) => s.quizStats);
  const recordQuiz = useGameStore((s) => s.recordQuiz);
  const [difficulty, setDifficulty] = useState<QuizDifficulty | "Any">("Any");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const pool = useMemo(() => {
    const all = getPositionQuizzes(player.position);
    return tactical ? all.filter((q) => q.topic) : all;
  }, [player.position, tactical]);

  const start = () => {
    setQuestions(
      pickRandomQuestions(pool, 10, difficulty === "Any" ? undefined : difficulty)
    );
    setIndex(0);
    setSelected(null);
    setFeedback(null);
  };

  const current = questions[index];

  const answer = (i: number) => {
    if (!current || selected !== null) return;
    setSelected(i);
    const correct = i === current.correctIndex;
    setFeedback(
      correct
        ? `Correct! ${current.explanation}`
        : `Not quite. ${current.explanation}`
    );
    recordQuiz(correct, current.difficulty, current.xp, tactical);
  };

  const next = () => {
    if (index + 1 >= questions.length) {
      setQuestions([]);
      return;
    }
    setIndex((x) => x + 1);
    setSelected(null);
    setFeedback(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">{title}</h1>
        <p className="text-white/60">
          Streak {quizStats.streak} · Best {quizStats.bestStreak} ·{" "}
          {quizStats.correct}/{quizStats.answered} correct
        </p>
      </div>

      {!current ? (
        <GlassCard hover={false} className="max-w-xl">
          <p className="mb-4 text-sm text-white/60">
            {tactical
              ? "Formations, offside, pressing, set pieces & more."
              : `Questions tailored for ${player.position} (+ general football IQ).`}
          </p>
          <label className="block text-sm text-white/70">Difficulty</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["Any", "Easy", "Medium", "Hard", "Elite"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`rounded-full px-4 py-2 text-sm ${
                  difficulty === d
                    ? "bg-gold-500 text-pitch-950"
                    : "border border-white/15 bg-white/5"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button className="btn-primary mt-6" onClick={start}>
            Start 10 Questions
          </button>
        </GlassCard>
      ) : (
        <GlassCard hover={false} className="max-w-2xl">
          <div className="flex justify-between text-xs text-white/40">
            <span>
              Q{index + 1}/{questions.length} · {current.difficulty}
            </span>
            <span>+{current.xp} XP</span>
          </div>
          <h2 className="mt-3 font-display text-2xl md:text-3xl">{current.question}</h2>
          <div className="mt-6 grid gap-2">
            {current.answers.map((a, i) => {
              let cls = "border-white/15 bg-white/5 hover:border-white/30";
              if (selected !== null) {
                if (i === current.correctIndex) cls = "border-emerald-400 bg-emerald-500/20";
                else if (i === selected) cls = "border-red-400 bg-red-500/20";
              }
              return (
                <button
                  key={a}
                  type="button"
                  disabled={selected !== null}
                  onClick={() => answer(i)}
                  className={`rounded-xl border p-4 text-left transition ${cls}`}
                >
                  {a}
                </button>
              );
            })}
          </div>
          {feedback && (
            <div className="mt-4 rounded-xl bg-black/30 p-4 text-sm text-white/80">
              {feedback}
              <button className="btn-primary mt-4 block" onClick={next}>
                {index + 1 >= questions.length ? "Finish" : "Next"}
              </button>
            </div>
          )}
        </GlassCard>
      )}
    </div>
  );
}
