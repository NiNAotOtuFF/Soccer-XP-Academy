"use client";

import { RequirePlayer } from "@/components/RequirePlayer";
import { QuizSession } from "@/components/QuizSession";

export default function TacticalPage() {
  return (
    <RequirePlayer>
      <QuizSession tactical title="Tactical IQ" />
    </RequirePlayer>
  );
}
