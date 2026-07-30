"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui";
import { useAuthStore } from "@/store/authStore";
import { useGameStore } from "@/store/gameStore";
import { isValidEmail, isValidUsername } from "@/lib/auth";

type Mode = "login" | "signup";

export default function AccountPage() {
  const router = useRouter();
  const player = useGameStore((s) => s.player);
  const hydrated = useGameStore((s) => s.hydrated);
  const status = useAuthStore((s) => s.status);
  const profile = useAuthStore((s) => s.profile);
  const busy = useAuthStore((s) => s.busy);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const signOut = useAuthStore((s) => s.signOut);
  const syncNow = useAuthStore((s) => s.syncNow);

  const [mode, setMode] = useState<Mode>(player ? "signup" : "login");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const title = useMemo(() => {
    if (profile) return "Your Account";
    if (player) return "Link This Save";
    return mode === "login" ? "Log In" : "Create Account";
  }, [profile, player, mode]);

  if (!hydrated || status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-gold-500 border-t-transparent" />
      </div>
    );
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setOkMsg(null);
    clearError();

    if (mode === "signup") {
      if (!isValidEmail(email)) {
        setLocalError("Enter a valid Gmail / email address.");
        return;
      }
      if (!isValidUsername(username)) {
        setLocalError("Username: 3–20 letters, numbers, or underscores.");
        return;
      }
      if (password.length < 6) {
        setLocalError("Password must be at least 6 characters.");
        return;
      }
      if (password !== confirm) {
        setLocalError("Passwords don’t match.");
        return;
      }
      const ok = await signUp(email, password, username);
      if (!ok) return;
      setOkMsg(
        player
          ? "Account linked — log in on another device to continue this save."
          : "Account created."
      );
      if (!useGameStore.getState().player) {
        router.push("/welcome");
      } else {
        router.push("/dashboard");
      }
      return;
    }

    if (!email.trim()) {
      setLocalError("Enter your email or username.");
      return;
    }
    if (password.length < 6) {
      setLocalError("Enter your password.");
      return;
    }
    const ok = await signIn(email.trim(), password);
    if (!ok) return;
    setOkMsg("Logged in.");
    if (!useGameStore.getState().player) {
      router.push("/welcome");
    } else {
      router.push("/dashboard");
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <Link href={player ? "/dashboard" : "/"} className="font-display text-3xl text-gold-400">
          Soccer XP Academy
        </Link>
        <h1 className="mt-3 font-display text-4xl text-white">{title}</h1>
        <p className="mt-2 text-sm text-white/60">
          {player && !profile
            ? "You’re already playing on this device. Create an account to use the same save on other devices (same Wi‑Fi / same server)."
            : "Gmail (or any email) + username + password."}
        </p>
      </div>

      {profile ? (
        <GlassCard hover={false} className="space-y-4">
          <div>
            <div className="text-xs uppercase tracking-wide text-white/40">Username</div>
            <div className="font-display text-2xl text-gold-400">@{profile.username}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-white/40">Email</div>
            <div className="text-white">{profile.email}</div>
          </div>
          {player && (
            <p className="text-sm text-white/60">
              Linked to <span className="text-white">{player.name}</span> · Lv {player.level}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={async () => {
                await syncNow();
                setOkMsg("Progress synced.");
              }}
            >
              Sync Now
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={() => void signOut()}
            >
              Log Out
            </button>
            {player && (
              <Link href="/dashboard" className="btn-secondary">
                Back to Dashboard
              </Link>
            )}
          </div>
          {okMsg && <p className="text-sm text-emerald-300">{okMsg}</p>}
          {error && <p className="text-sm text-red-300">{error}</p>}
        </GlassCard>
      ) : (
        <GlassCard hover={false}>
          <div className="mb-4 flex gap-2">
            <button
              type="button"
              className={`flex-1 rounded-lg px-3 py-2 text-sm ${
                mode === "login" ? "bg-gold-500/20 text-gold-400" : "bg-black/20 text-white/60"
              }`}
              onClick={() => {
                setMode("login");
                clearError();
                setLocalError(null);
              }}
            >
              Log In
            </button>
            <button
              type="button"
              className={`flex-1 rounded-lg px-3 py-2 text-sm ${
                mode === "signup" ? "bg-gold-500/20 text-gold-400" : "bg-black/20 text-white/60"
              }`}
              onClick={() => {
                setMode("signup");
                clearError();
                setLocalError(null);
              }}
            >
              Sign Up
            </button>
          </div>

          <form className="space-y-3" onSubmit={onSubmit}>
            {mode === "signup" ? (
              <>
                <label className="block text-sm">
                  <span className="text-white/50">Gmail / Email</span>
                  <input
                    type="email"
                    autoComplete="email"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 outline-none focus:border-gold-500"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    required
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-white/50">Username</span>
                  <input
                    type="text"
                    autoComplete="username"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 outline-none focus:border-gold-500"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="pitchwizard"
                    required
                  />
                </label>
              </>
            ) : (
              <label className="block text-sm">
                <span className="text-white/50">Email or Username</span>
                <input
                  type="text"
                  autoComplete="username"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 outline-none focus:border-gold-500"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com or username"
                  required
                />
              </label>
            )}

            <label className="block text-sm">
              <span className="text-white/50">Password</span>
              <input
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 outline-none focus:border-gold-500"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </label>

            {mode === "signup" && (
              <label className="block text-sm">
                <span className="text-white/50">Confirm Password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 outline-none focus:border-gold-500"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  minLength={6}
                />
              </label>
            )}

            {(localError || error) && (
              <p className="text-sm text-red-300">{localError || error}</p>
            )}
            {okMsg && <p className="text-sm text-emerald-300">{okMsg}</p>}

            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "signup"
                  ? player
                    ? "Create Account & Link Save"
                    : "Create Account"
                  : "Log In"}
            </button>
          </form>

          <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm text-white/50">
            {player ? (
              <Link href="/dashboard" className="text-gold-400 hover:underline">
                Continue playing without linking
              </Link>
            ) : (
              <Link href="/" className="hover:underline">
                Back home
              </Link>
            )}
          </div>
        </GlassCard>
      )}
    </div>
  );
}
