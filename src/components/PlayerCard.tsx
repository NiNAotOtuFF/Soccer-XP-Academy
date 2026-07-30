"use client";

import { motion } from "framer-motion";
import type { PlayerProfile } from "@/lib/types";
import { POSITION_SHORT } from "@/lib/constants";

export function PlayerCard({ player }: { player: PlayerProfile }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-2xl border border-gold-500/40 bg-gradient-to-br from-pitch-700 via-pitch-800 to-pitch-950 p-5 shadow-gold"
    >
      <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gold-500/10 blur-2xl" />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-gold-400/80">Player Card</p>
          <h3 className="mt-1 font-display text-3xl text-white">{player.name}</h3>
          <p className="text-sm text-white/60">
            {player.position} · {player.country}
          </p>
        </div>
        <div className="flex h-16 w-16 flex-col items-center justify-center rounded-xl border border-gold-500/50 bg-black/30">
          <span className="font-display text-3xl text-gold-400">{player.overallRating}</span>
          <span className="text-[10px] uppercase text-white/50">OVR</span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
        <div className="rounded-lg bg-black/20 p-2">
          <div className="text-white/50">POS</div>
          <div className="font-semibold text-gold-400">{POSITION_SHORT[player.position]}</div>
        </div>
        <div className="rounded-lg bg-black/20 p-2">
          <div className="text-white/50">LVL</div>
          <div className="font-semibold">{player.level}</div>
        </div>
        <div className="rounded-lg bg-black/20 p-2">
          <div className="text-white/50">XP</div>
          <div className="font-semibold">{player.xp}</div>
        </div>
        <div className="rounded-lg bg-black/20 p-2">
          <div className="text-white/50">FOOT</div>
          <div className="font-semibold">{player.preferredFoot[0]}</div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-white/50">
        <span>⭐ {player.favoritePlayer}</span>
        <span>·</span>
        <span>🏟️ {player.favoriteClub}</span>
      </div>
    </motion.div>
  );
}
