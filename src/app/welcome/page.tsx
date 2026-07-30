"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  COUNTRIES,
  EXPERIENCE_LEVELS,
  POSITIONS,
  SOCCER_EXPERIENCE,
} from "@/lib/constants";
import type { ExperienceLevel, Position, PreferredFoot, SoccerExperience } from "@/lib/types";
import { useGameStore } from "@/store/gameStore";
import { useAuthStore } from "@/store/authStore";
import { PlayerCard } from "@/components/PlayerCard";

const STEPS = ["Identity", "Experience", "Position", "Favorites", "Card"] as const;

export default function WelcomePage() {
  const router = useRouter();
  const createPlayer = useGameStore((s) => s.createPlayer);
  const linkPlayerAccount = useGameStore((s) => s.linkPlayerAccount);
  const player = useGameStore((s) => s.player);
  const profile = useAuthStore((s) => s.profile);
  const syncNow = useAuthStore((s) => s.syncNow);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: "",
    age: 16,
    country: "United States",
    height: 175,
    preferredFoot: "Right" as PreferredFoot,
    soccerExperience: "1-3 Years" as SoccerExperience,
    experienceLevel: "Beginner" as ExperienceLevel,
    position: "Striker" as Position,
    favoritePlayer: "",
    favoriteClub: "",
  });

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const submit = () => {
    if (!form.name.trim()) return;
    createPlayer({
      ...form,
      name: form.name.trim(),
      favoritePlayer: form.favoritePlayer.trim() || "Messi",
      favoriteClub: form.favoriteClub.trim() || "Academy FC",
    });
    if (profile) {
      linkPlayerAccount(profile);
      void syncNow();
    }
    setStep(4);
  };

  const current = useGameStore.getState().player ?? player;

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 py-10">
      <h1 className="font-display text-4xl text-gold-400 md:text-5xl">Player Creation</h1>
      <p className="mt-2 text-white/60">Build your academy identity and generate your card.</p>

      <div className="mt-6 flex gap-2">
        {STEPS.map((label, i) => (
          <div
            key={label}
            className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-gold-500" : "bg-white/10"}`}
          />
        ))}
      </div>
      <p className="mt-2 text-xs uppercase tracking-widest text-white/40">{STEPS[step]}</p>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="glass mt-6 rounded-2xl p-6"
        >
          {step === 0 && (
            <div className="space-y-4">
              <Field label="Name">
                <input
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-gold-500/60"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your player name"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Age">
                  <input
                    type="number"
                    min={8}
                    max={45}
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-gold-500/60"
                    value={form.age}
                    onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Height (cm)">
                  <input
                    type="number"
                    min={140}
                    max={210}
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-gold-500/60"
                    value={form.height}
                    onChange={(e) => setForm({ ...form, height: Number(e.target.value) })}
                  />
                </Field>
              </div>
              <Field label="Country">
                <select
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-gold-500/60"
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Preferred Foot">
                <div className="flex flex-wrap gap-2">
                  {(["Right", "Left", "Both"] as PreferredFoot[]).map((f) => (
                    <Chip
                      key={f}
                      active={form.preferredFoot === f}
                      onClick={() => setForm({ ...form, preferredFoot: f })}
                    >
                      {f}
                    </Chip>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <Field label="Soccer Experience">
                <div className="flex flex-wrap gap-2">
                  {SOCCER_EXPERIENCE.map((e) => (
                    <Chip
                      key={e}
                      active={form.soccerExperience === e}
                      onClick={() => setForm({ ...form, soccerExperience: e })}
                    >
                      {e}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Experience Level">
                <div className="flex flex-wrap gap-2">
                  {EXPERIENCE_LEVELS.map((e) => (
                    <Chip
                      key={e}
                      active={form.experienceLevel === e}
                      onClick={() => setForm({ ...form, experienceLevel: e })}
                    >
                      {e}
                    </Chip>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {step === 2 && (
            <Field label="Preferred Position">
              <div className="grid gap-2 sm:grid-cols-2">
                {POSITIONS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setForm({ ...form, position: p })}
                    className={`rounded-xl border p-4 text-left transition ${
                      form.position === p
                        ? "border-gold-500 bg-gold-500/15 text-gold-400"
                        : "border-white/10 bg-white/5 hover:border-white/30"
                    }`}
                  >
                    <div className="font-display text-xl">{p}</div>
                  </button>
                ))}
              </div>
            </Field>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <Field label="Favorite Professional Player">
                <input
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-gold-500/60"
                  value={form.favoritePlayer}
                  onChange={(e) => setForm({ ...form, favoritePlayer: e.target.value })}
                  placeholder="e.g. Haaland"
                />
              </Field>
              <Field label="Favorite Club">
                <input
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-gold-500/60"
                  value={form.favoriteClub}
                  onChange={(e) => setForm({ ...form, favoriteClub: e.target.value })}
                  placeholder="e.g. Arsenal"
                />
              </Field>
            </div>
          )}

          {step === 4 && current && (
            <div className="space-y-4">
              <PlayerCard player={current} />
              <p className="text-sm text-white/60">
                Profile generated. Your journey starts on the dashboard.
              </p>
            </div>
          )}

          <div className="mt-8 flex justify-between">
            <button
              type="button"
              className="btn-ghost"
              onClick={back}
              disabled={step === 0 || step === 4}
            >
              Back
            </button>
            {step < 3 && (
              <button
                type="button"
                className="btn-primary"
                onClick={next}
                disabled={step === 0 && !form.name.trim()}
              >
                Continue
              </button>
            )}
            {step === 3 && (
              <button type="button" className="btn-primary" onClick={submit}>
                Generate Profile
              </button>
            )}
            {step === 4 && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => router.push("/dashboard")}
              >
                Enter Academy
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-white/70">{label}</span>
      {children}
    </label>
  );
}

function Chip({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-2 text-sm transition ${
        active
          ? "bg-gold-500 text-pitch-950"
          : "border border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}
