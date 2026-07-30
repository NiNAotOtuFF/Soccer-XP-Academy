/**
 * Save adapters — localStorage is primary via Zustand persist.
 * Cloud sync is handled by authStore + Firestore when Firebase is configured.
 */
import type { GameState } from "./types";
import { SAVE_KEY } from "./constants";

export interface SaveAdapter {
  load(): Promise<Partial<GameState> | null>;
  save(state: Partial<GameState>): Promise<void>;
  clear(): Promise<void>;
}

export function createLocalSaveAdapter(): SaveAdapter {
  return {
    async load() {
      if (typeof window === "undefined") return null;
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as Partial<GameState>;
      } catch {
        return null;
      }
    },
    async save(state) {
      if (typeof window === "undefined") return;
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    },
    async clear() {
      if (typeof window === "undefined") return;
      localStorage.removeItem(SAVE_KEY);
    },
  };
}
