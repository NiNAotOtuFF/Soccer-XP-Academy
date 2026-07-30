/**
 * Audio manager — Howler-ready.
 * Uses Web Audio oscillators as lightweight placeholders so the app
 * works without shipping large binary assets. Swap `src` paths for real SFX later.
 */
import { Howl, Howler } from "howler";

type SfxId =
  | "click"
  | "goal"
  | "kick"
  | "whistle"
  | "levelup"
  | "achievement"
  | "crowd";

const tones: Record<SfxId, number> = {
  click: 880,
  goal: 523,
  kick: 200,
  whistle: 1400,
  levelup: 660,
  achievement: 784,
  crowd: 180,
};

let unlocked = false;

function beep(freq: number, duration = 0.12, volume = 0.15) {
  if (typeof window === "undefined") return;
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    osc.type = freq > 1000 ? "square" : "sine";
    gain.gain.value = volume;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.stop(ctx.currentTime + duration);
    setTimeout(() => ctx.close(), duration * 1000 + 50);
  } catch {
    // ignore
  }
}

/** Optional Howl instances for future asset wiring */
const howls: Partial<Record<SfxId, Howl>> = {};

export const audio = {
  unlock() {
    unlocked = true;
  },
  setMuted(muted: boolean) {
    Howler.mute(muted);
  },
  setVolume(v: number) {
    Howler.volume(v);
  },
  play(id: SfxId) {
    if (!unlocked) return;
    if (howls[id]) {
      howls[id]!.play();
      return;
    }
    beep(tones[id], id === "crowd" ? 0.4 : 0.1, id === "crowd" ? 0.08 : 0.12);
  },
};
