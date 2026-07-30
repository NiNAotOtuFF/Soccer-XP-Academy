"use client";

import { RequirePlayer } from "@/components/RequirePlayer";
import { GlassCard } from "@/components/ui";
import { DEFAULT_CONTROLS } from "@/lib/constants";
import { useGameStore } from "@/store/gameStore";
import type { ControlBindings, GameSettings } from "@/lib/types";

export default function SettingsPage() {
  return (
    <RequirePlayer>
      <SettingsInner />
    </RequirePlayer>
  );
}

function SettingsInner() {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const setAcc = (partial: Partial<GameSettings["accessibility"]>) =>
    updateSettings({ accessibility: { ...settings.accessibility, ...partial } });
  const setAudio = (partial: Partial<GameSettings["audio"]>) =>
    updateSettings({ audio: { ...settings.audio, ...partial } });

  const rebind = (key: keyof ControlBindings) => {
    const handler = (e: KeyboardEvent) => {
      e.preventDefault();
      updateSettings({
        controls: { ...settings.controls, [key]: e.code },
      });
      window.removeEventListener("keydown", handler);
    };
    window.addEventListener("keydown", handler, { once: true });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Settings</h1>
        <p className="text-white/60">Accessibility, audio, controls, and match preferences.</p>
      </div>

      <GlassCard hover={false}>
        <h2 className="font-display text-2xl text-gold-400">Accessibility</h2>
        <div className="mt-4 space-y-3 text-sm">
          <Toggle
            label="Colorblind mode"
            checked={settings.accessibility.colorblindMode}
            onChange={(v) => setAcc({ colorblindMode: v })}
          />
          <Toggle
            label="Subtitles"
            checked={settings.accessibility.subtitles}
            onChange={(v) => setAcc({ subtitles: v })}
          />
          <Toggle
            label="Reduced motion"
            checked={settings.accessibility.reducedMotion}
            onChange={(v) => setAcc({ reducedMotion: v })}
          />
          <label className="flex items-center justify-between">
            <span>Text size</span>
            <select
              className="rounded-lg border border-white/15 bg-black/40 px-3 py-2"
              value={settings.accessibility.textSize}
              onChange={(e) =>
                setAcc({ textSize: e.target.value as "sm" | "md" | "lg" })
              }
            >
              <option value="sm">Small</option>
              <option value="md">Medium</option>
              <option value="lg">Large</option>
            </select>
          </label>
        </div>
      </GlassCard>

      <GlassCard hover={false}>
        <h2 className="font-display text-2xl text-gold-400">Audio</h2>
        <div className="mt-4 space-y-3 text-sm">
          <Toggle
            label="Mute all"
            checked={settings.audio.muted}
            onChange={(v) => setAudio({ muted: v })}
          />
          {(["master", "music", "sfx"] as const).map((k) => (
            <label key={k} className="block capitalize">
              {k}
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.audio[k]}
                onChange={(e) => setAudio({ [k]: Number(e.target.value) })}
                className="mt-1 w-full"
              />
            </label>
          ))}
        </div>
      </GlassCard>

      <GlassCard hover={false}>
        <h2 className="font-display text-2xl text-gold-400">Match</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-sm">
          <label>
            Difficulty
            <select
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2"
              value={settings.matchDifficulty}
              onChange={(e) =>
                updateSettings({
                  matchDifficulty: e.target.value as GameSettings["matchDifficulty"],
                })
              }
            >
              {["Amateur", "Semi-Pro", "Professional", "World Class", "Legendary"].map(
                (d) => (
                  <option key={d}>{d}</option>
                )
              )}
            </select>
          </label>
          <label>
            Weather
            <select
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2"
              value={settings.weather}
              onChange={(e) =>
                updateSettings({ weather: e.target.value as GameSettings["weather"] })
              }
            >
              {["Clear", "Rain", "Snow", "Windy"].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            Time of day
            <select
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2"
              value={settings.timeOfDay}
              onChange={(e) =>
                updateSettings({
                  timeOfDay: e.target.value as GameSettings["timeOfDay"],
                })
              }
            >
              <option>Day</option>
              <option>Night</option>
            </select>
          </label>
        </div>
      </GlassCard>

      <GlassCard hover={false}>
        <h2 className="font-display text-2xl text-gold-400">Rebindable Controls</h2>
        <p className="mt-1 text-xs text-white/50">Click a control, then press a new key.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(DEFAULT_CONTROLS) as (keyof ControlBindings)[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => rebind(k)}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-left text-xs hover:border-gold-500/40"
            >
              <span className="capitalize text-white/60">{k}</span>
              <span className="font-mono text-gold-400">{settings.controls[k]}</span>
            </button>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-amber-400"
      />
    </label>
  );
}
