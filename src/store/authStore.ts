"use client";

import { create } from "zustand";
import {
  loadCloudSave,
  loadSessionProfile,
  saveCloudSave,
  signInAccount,
  signOutAccount,
  signUpAccount,
  type AuthProfile,
} from "@/lib/auth";
import { useGameStore } from "@/store/gameStore";
import type { GameState } from "@/lib/types";

type AuthStatus = "loading" | "ready";

interface AuthStore {
  status: AuthStatus;
  profile: AuthProfile | null;
  /** Always true — local API auth works without Firebase */
  configured: boolean;
  error: string | null;
  busy: boolean;
  init: () => () => void;
  clearError: () => void;
  signUp: (email: string, password: string, username: string) => Promise<boolean>;
  signIn: (emailOrUsername: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
}

async function afterAuth(profile: AuthProfile) {
  const store = useGameStore.getState();
  const cloud = (await loadCloudSave()) as Partial<GameState> | null;

  if (store.player) {
    // Keep this device's progress and upload it (your existing save)
    store.linkPlayerAccount(profile);
    await saveCloudSave(store.exportSaveSlice());
  } else if (cloud?.player) {
    store.applyCloudSave(cloud);
    store.linkPlayerAccount(profile);
  }
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: "loading",
  profile: null,
  configured: true,
  error: null,
  busy: false,

  clearError: () => set({ error: null }),

  init: () => {
    let cancelled = false;
    (async () => {
      try {
        const profile = await loadSessionProfile();
        if (!cancelled) set({ status: "ready", profile });
      } catch {
        if (!cancelled) set({ status: "ready", profile: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  },

  signUp: async (email, password, username) => {
    set({ busy: true, error: null });
    try {
      const profile = await signUpAccount({ email, password, username });
      await afterAuth(profile);
      set({ profile, busy: false });
      return true;
    } catch (err) {
      set({
        busy: false,
        error: err instanceof Error ? err.message : "Signup failed",
      });
      return false;
    }
  },

  signIn: async (emailOrUsername, password) => {
    set({ busy: true, error: null });
    try {
      const profile = await signInAccount({ emailOrUsername, password });
      await afterAuth(profile);
      set({ profile, busy: false });
      return true;
    } catch (err) {
      set({
        busy: false,
        error: err instanceof Error ? err.message : "Login failed",
      });
      return false;
    }
  },

  signOut: async () => {
    set({ busy: true, error: null });
    try {
      await signOutAccount();
      set({ profile: null, busy: false });
    } catch (err) {
      set({
        busy: false,
        error: err instanceof Error ? err.message : "Logout failed",
      });
    }
  },

  syncNow: async () => {
    const slice = useGameStore.getState().exportSaveSlice();
    if (!slice.player) return;
    await saveCloudSave(slice);
  },
}));
