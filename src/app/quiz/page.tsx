"use client";

import { RequirePlayer } from "@/components/RequirePlayer";
import { QuizSession } from "@/components/QuizSession";

export default function QuizPage() {
  return (
    <RequirePlayer>
      <QuizSession tactical={false} title="Position Knowledge Tests" />
    </RequirePlayer>
  );
}
