"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useGameStore } from "@/store/gameStore";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const STATS = [
  "100+ Achievements",
  "Position Training",
  "Tactical IQ Quizzes",
  "5v5 Practice Matches",
  "RPG Leveling",
  "Daily Challenges",
  "Skill Mini-Games",
  "Progress Tracking",
];

const FEATURES = [
  {
    title: "XP System",
    body: "Earn XP from every drill, quiz, and match. Level up to unlock new features.",
  },
  {
    title: "Training",
    body: "Position-specific drills with timers, accuracy scoring, and star ratings.",
  },
  {
    title: "Practice Match",
    body: "Top-down 5v5 Phaser matches with AI teammates, physics, and rewards.",
  },
  {
    title: "Achievements",
    body: "Chase 100+ badges — from first goal to Level 100 Legend.",
  },
  {
    title: "Progress Tracking",
    body: "Charts for XP, win rate, attributes, and recent improvements.",
  },
  {
    title: "Academy Shop",
    body: "Spend coins on kits, boots, stadiums, trails, and titles.",
  },
];

export default function LandingPage() {
  const player = useGameStore((s) => s.player);
  const hydrated = useGameStore((s) => s.hydrated);
  const router = useRouter();

  useEffect(() => {
    if (hydrated && player) router.replace("/dashboard");
  }, [hydrated, player, router]);

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Stadium lights */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[10%] top-0 h-64 w-32 animate-stadium-lights bg-gradient-to-b from-yellow-100/30 to-transparent blur-2xl" />
        <div className="absolute right-[15%] top-0 h-72 w-40 animate-stadium-lights bg-gradient-to-b from-yellow-50/25 to-transparent blur-2xl [animation-delay:1s]" />
        <div className="absolute left-1/2 top-0 h-56 w-36 -translate-x-1/2 animate-stadium-lights bg-gradient-to-b from-white/20 to-transparent blur-3xl [animation-delay:2s]" />
        {/* Particles */}
        {Array.from({ length: 18 }).map((_, i) => (
          <motion.span
            key={i}
            className="absolute h-1 w-1 rounded-full bg-gold-400/40"
            style={{ left: `${(i * 17) % 100}%`, top: `${(i * 23) % 100}%` }}
            animate={{ y: [0, -30, 0], opacity: [0.2, 0.8, 0.2] }}
            transition={{ duration: 4 + (i % 5), repeat: Infinity, delay: i * 0.2 }}
          />
        ))}
      </div>

      <section className="relative mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-center px-4 pb-16 pt-20">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-display text-5xl tracking-widest text-gold-400 md:text-7xl"
        >
          Soccer XP Academy
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mt-4 max-w-3xl font-display text-4xl leading-none text-white md:text-6xl"
        >
          Become the Best Football Player You Can Be
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="mt-4 max-w-xl text-lg text-white/70"
        >
          Train like FIFA Career Mode. Learn like Duolingo. Level up like an RPG.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-8 flex flex-wrap gap-4"
        >
          <Link href="/account" className="btn-primary">
            Start Journey
          </Link>
          <Link href="/account" className="btn-secondary">
            Log In
          </Link>
          <a href="#features" className="btn-secondary">
            Learn More
          </a>
        </motion.div>

        <motion.div
          className="pointer-events-none absolute right-[8%] top-28 hidden h-28 w-28 animate-float md:block"
          aria-hidden
        >
          <div className="flex h-full w-full items-center justify-center rounded-full bg-white shadow-glow">
            <div className="h-[85%] w-[85%] rounded-full border-2 border-dashed border-pitch-800/40 bg-[radial-gradient(circle_at_30%_30%,#fff,#ddd)]" />
          </div>
        </motion.div>
      </section>

      <div className="relative border-y border-white/10 bg-black/20 py-3 overflow-hidden">
        <div className="flex w-max animate-scroll-stats gap-10 whitespace-nowrap px-4 text-sm text-gold-400/90">
          {[...STATS, ...STATS].map((s, i) => (
            <span key={i} className="inline-flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
              {s}
            </span>
          ))}
        </div>
      </div>

      <section id="features" className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="section-title">Everything You Need to Level Up</h2>
        <p className="mt-2 max-w-2xl text-white/60">
          Features, XP, training, practice matches, achievements, and progress — one academy.
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="glass rounded-2xl p-6"
            >
              <h3 className="font-display text-2xl text-gold-400">{f.title}</h3>
              <p className="mt-2 text-sm text-white/70">{f.body}</p>
            </motion.div>
          ))}
        </div>
        <div className="mt-12 text-center">
          <Link href="/account" className="btn-primary">
            Create Account
          </Link>
        </div>
      </section>
    </div>
  );
}
