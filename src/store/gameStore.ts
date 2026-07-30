import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { ACHIEVEMENTS } from "@/data/achievements";
import { DAILY_CHALLENGES, WEEKLY_CHALLENGES } from "@/data/challenges";
import { SHOP_ITEMS } from "@/data/shop";
import {
  DEFAULT_SETTINGS,
  FEATURE_UNLOCKS,
  SAVE_KEY,
  calcOverall,
  generateAttributes,
  levelFromXp,
} from "@/lib/constants";
import type {
  ActivityItem,
  ChallengeProgress,
  ExperienceLevel,
  GameSettings,
  GameState,
  MatchStats,
  PlayerAttributes,
  PlayerProfile,
  Position,
  PreferredFoot,
  QuizDifficulty,
  SoccerExperience,
} from "@/lib/types";

export interface CreatePlayerInput {
  name: string;
  age: number;
  country: string;
  height: number;
  preferredFoot: PreferredFoot;
  soccerExperience: SoccerExperience;
  experienceLevel: ExperienceLevel;
  position: Position;
  favoritePlayer: string;
  favoriteClub: string;
}

interface GameStore extends GameState {
  hydrate: () => void;
  createPlayer: (input: CreatePlayerInput) => void;
  addXp: (amount: number, message?: string) => void;
  addCoins: (amount: number) => void;
  spendCoins: (amount: number) => boolean;
  updateAttributes: (boosts: Partial<PlayerAttributes>) => void;
  recordTraining: (drillId: string, score: number, stars: number, minutes: number) => void;
  recordQuiz: (correct: boolean, difficulty: QuizDifficulty, xp: number, tactical?: boolean) => void;
  recordSkillChallenge: (id: string, score: number, xp: number) => void;
  recordMatch: (result: {
    outcome: "win" | "draw" | "loss";
    goals: number;
    assists: number;
    cleanSheet: boolean;
    passes: number;
    successfulPasses: number;
    tackles: number;
    interceptions: number;
    shots: number;
    shotsOnTarget: number;
    motm: boolean;
    xpEarned: number;
  }) => void;
  claimChallenge: (id: string, weekly?: boolean) => void;
  buyItem: (itemId: string) => boolean;
  equipItem: (itemId: string) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  pushActivity: (item: Omit<ActivityItem, "id" | "timestamp">) => void;
  resetDailyWeeklyIfNeeded: () => void;
  checkAchievements: () => void;
  bumpChallenge: (metric: string, amount: number) => void;
  /** Replace local progress with a cloud save (other device login) */
  applyCloudSave: (save: Partial<GameState>) => void;
  /** Attach auth identity to the current player without resetting progress */
  linkPlayerAccount: (info: { authUid: string; email: string; username: string }) => void;
  /** Snapshot used for cloud sync / leaderboards */
  exportSaveSlice: () => Partial<GameState>;
}

function emptyQuizStats() {
  return {
    answered: 0,
    correct: 0,
    streak: 0,
    bestStreak: 0,
    byDifficulty: {
      Easy: { answered: 0, correct: 0 },
      Medium: { answered: 0, correct: 0 },
      Hard: { answered: 0, correct: 0 },
      Elite: { answered: 0, correct: 0 },
    },
  };
}

function emptyMatchStats(): MatchStats {
  return {
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goals: 0,
    assists: 0,
    cleanSheets: 0,
    hatTricks: 0,
    passes: 0,
    successfulPasses: 0,
    tackles: 0,
    interceptions: 0,
    shots: 0,
    shotsOnTarget: 0,
    winStreak: 0,
    bestWinStreak: 0,
    motm: 0,
  };
}

function achievementProgressList() {
  return ACHIEVEMENTS.map((a) => ({
    id: a.id,
    unlocked: false,
    progress: 0,
  }));
}

function challengeList(defs: typeof DAILY_CHALLENGES): ChallengeProgress[] {
  return defs.map((c) => ({
    id: c.id,
    progress: 0,
    completed: false,
    claimed: false,
  }));
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function weekKey() {
  const d = new Date();
  const onejan = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - onejan.getTime()) / 86400000 + onejan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${week}`;
}

function unlockFeaturesForLevel(level: number): string[] {
  return FEATURE_UNLOCKS.filter((f) => f.level <= level).map((f) => f.id);
}

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      player: null,
      achievements: achievementProgressList(),
      dailyChallenges: challengeList(DAILY_CHALLENGES),
      weeklyChallenges: challengeList(WEEKLY_CHALLENGES),
      trainingBests: [],
      quizStats: emptyQuizStats(),
      matchStats: emptyMatchStats(),
      activity: [],
      xpHistory: [],
      settings: DEFAULT_SETTINGS,
      featureUnlocks: unlockFeaturesForLevel(1),
      lastDailyReset: todayKey(),
      lastWeeklyReset: weekKey(),
      hydrated: false,

      hydrate: () => set({ hydrated: true }),

      bumpChallenge: (metric, amount) => {
        const bump = (list: ChallengeProgress[], defs: typeof DAILY_CHALLENGES) =>
          list.map((c) => {
            const def = defs.find((d) => d.id === c.id);
            if (!def || def.metric !== metric || c.completed) return c;
            const progress = c.progress + amount;
            return { ...c, progress, completed: progress >= def.target };
          });
        set({
          dailyChallenges: bump(get().dailyChallenges, DAILY_CHALLENGES),
          weeklyChallenges: bump(get().weeklyChallenges, WEEKLY_CHALLENGES),
        });
      },

      createPlayer: (input) => {
        const attributes = generateAttributes(input.experienceLevel, input.position);
        const overallRating = calcOverall(attributes, input.position);
        const player: PlayerProfile = {
          id: uid(),
          ...input,
          overallRating,
          xp: 0,
          coins: 250,
          level: 1,
          attributes,
          createdAt: new Date().toISOString(),
          avatarId: "avatar-classic",
          equipped: {
            boots: "boots-basic",
            jersey: "jersey-home",
            ball: "ball-academy",
            stadiumTheme: "stadium-night",
            celebration: "cele-classic",
            title: "title-rookie",
            frame: "frame-basic",
          },
          inventory: [
            "avatar-classic",
            "boots-basic",
            "jersey-home",
            "ball-academy",
            "stadium-night",
            "cele-classic",
            "title-rookie",
            "frame-basic",
          ],
        };
        set({
          player,
          achievements: achievementProgressList(),
          dailyChallenges: challengeList(DAILY_CHALLENGES),
          weeklyChallenges: challengeList(WEEKLY_CHALLENGES),
          trainingBests: [],
          quizStats: emptyQuizStats(),
          matchStats: emptyMatchStats(),
          activity: [
            {
              id: uid(),
              type: "level",
              message: `Welcome to the Academy, ${player.name}!`,
              timestamp: new Date().toISOString(),
            },
          ],
          xpHistory: [{ date: todayKey(), xp: 0 }],
          featureUnlocks: unlockFeaturesForLevel(1),
        });
        get().checkAchievements();
        get().addXp(100, "Welcome bonus");
        get().addCoins(50);
      },

      addXp: (amount, message) => {
        const { player } = get();
        if (!player || amount === 0) return;
        const prevLevel = player.level;
        const newXp = Math.max(0, player.xp + amount);
        const newLevel = levelFromXp(newXp);
        const history = [...get().xpHistory];
        const today = todayKey();
        const idx = history.findIndex((h) => h.date === today);
        if (amount > 0) {
          if (idx >= 0) history[idx] = { ...history[idx], xp: history[idx].xp + amount };
          else history.push({ date: today, xp: amount });
        }

        set({
          player: { ...player, xp: newXp, level: newLevel },
          xpHistory: history.slice(-60),
          featureUnlocks: unlockFeaturesForLevel(newLevel),
        });

        if (amount > 0) get().bumpChallenge("xp", amount);
        if (message) {
          const sign = amount > 0 ? `+${amount}` : `${amount}`;
          get().pushActivity({
            type: "xp",
            message: `${sign} XP — ${message}`,
            meta: { amount },
          });
        }
        if (newLevel > prevLevel) {
          get().addCoins((newLevel - prevLevel) * 50);
          get().pushActivity({
            type: "level",
            message: `Level up! You reached level ${newLevel}`,
            meta: { level: newLevel },
          });
          get().bumpChallenge("levelUp", newLevel - prevLevel);
        }
        get().checkAchievements();
      },

      addCoins: (amount) => {
        const { player } = get();
        if (!player) return;
        set({ player: { ...player, coins: player.coins + amount } });
        get().checkAchievements();
      },

      spendCoins: (amount) => {
        const { player } = get();
        if (!player || player.coins < amount) return false;
        set({ player: { ...player, coins: player.coins - amount } });
        return true;
      },

      updateAttributes: (boosts) => {
        const { player } = get();
        if (!player) return;
        const attributes = { ...player.attributes };
        for (const [k, v] of Object.entries(boosts)) {
          const key = k as keyof PlayerAttributes;
          attributes[key] = Math.min(99, attributes[key] + (v ?? 0));
        }
        set({
          player: {
            ...player,
            attributes,
            overallRating: calcOverall(attributes, player.position),
          },
        });
        get().checkAchievements();
      },

      recordTraining: (drillId, score, stars, minutes) => {
        const bests = [...get().trainingBests];
        const existing = bests.find((b) => b.drillId === drillId);
        if (existing) {
          existing.attempts += 1;
          existing.lastPlayed = new Date().toISOString();
          if (score > existing.bestScore) existing.bestScore = score;
          if (stars > existing.bestStars) existing.bestStars = stars;
        } else {
          bests.push({
            drillId,
            bestScore: score,
            bestStars: stars,
            attempts: 1,
            lastPlayed: new Date().toISOString(),
          });
        }
        set({ trainingBests: bests });
        get().bumpChallenge("trainMinutes", minutes);
        if (drillId.includes("pass")) get().bumpChallenge("passingDrill", 1);
        get().bumpChallenge("trainAll", 1);
        get().pushActivity({
          type: "training",
          message: `Training complete — ${stars}★ (score ${score})`,
          meta: { score, stars },
        });
        get().checkAchievements();
      },

      recordQuiz: (correct, difficulty, xp, tactical) => {
        const quizStats = {
          ...get().quizStats,
          byDifficulty: { ...get().quizStats.byDifficulty },
        };
        quizStats.answered += 1;
        quizStats.byDifficulty[difficulty] = {
          ...quizStats.byDifficulty[difficulty],
          answered: quizStats.byDifficulty[difficulty].answered + 1,
        };
        if (correct) {
          quizStats.correct += 1;
          quizStats.streak += 1;
          quizStats.bestStreak = Math.max(quizStats.bestStreak, quizStats.streak);
          quizStats.byDifficulty[difficulty] = {
            ...quizStats.byDifficulty[difficulty],
            correct: quizStats.byDifficulty[difficulty].correct + 1,
          };
          set({ quizStats });
          get().addXp(xp + Math.min(20, quizStats.streak * 2), "Quiz correct");
        } else {
          quizStats.streak = 0;
          set({ quizStats });
        }
        get().bumpChallenge("quizzes", 1);
        if (tactical) get().bumpChallenge("tactical", 1);
        get().checkAchievements();
      },

      recordSkillChallenge: (id, score, xp) => {
        const drillId = `skill-${id}`;
        get().recordTraining(drillId, score, score >= 80 ? 3 : score >= 50 ? 2 : 1, 1);
        get().addXp(xp, `Skill: ${id}`);
      },

      recordMatch: (result) => {
        const matchStats = { ...get().matchStats };
        matchStats.played += 1;
        matchStats.goals += result.goals;
        matchStats.assists += result.assists;
        matchStats.passes += result.passes;
        matchStats.successfulPasses += result.successfulPasses;
        matchStats.tackles += result.tackles;
        matchStats.interceptions += result.interceptions;
        matchStats.shots += result.shots;
        matchStats.shotsOnTarget += result.shotsOnTarget;
        if (result.cleanSheet) matchStats.cleanSheets += 1;
        if (result.goals >= 3) matchStats.hatTricks += 1;
        if (result.motm) matchStats.motm += 1;
        if (result.outcome === "win") {
          matchStats.wins += 1;
          matchStats.winStreak += 1;
          matchStats.bestWinStreak = Math.max(
            matchStats.bestWinStreak,
            matchStats.winStreak
          );
          get().bumpChallenge("wins", 1);
        } else if (result.outcome === "draw") {
          matchStats.draws += 1;
          matchStats.winStreak = 0;
        } else {
          matchStats.losses += 1;
          matchStats.winStreak = 0;
        }
        if (result.goals) get().bumpChallenge("goals", result.goals);
        set({ matchStats });
        get().addXp(result.xpEarned, `Match ${result.outcome}`);
        get().addCoins(
          result.outcome === "win" ? 80 : result.outcome === "draw" ? 40 : 20
        );
        get().pushActivity({
          type: "match",
          message: `Match ${result.outcome.toUpperCase()} — ${result.goals}G ${result.assists}A`,
          meta: { goals: result.goals, assists: result.assists },
        });
        get().checkAchievements();
      },

      claimChallenge: (id, weekly) => {
        const key = weekly ? "weeklyChallenges" : "dailyChallenges";
        const list = get()[key].map((c) => ({ ...c }));
        const item = list.find((c) => c.id === id);
        if (!item || !item.completed || item.claimed) return;
        const defs = weekly ? WEEKLY_CHALLENGES : DAILY_CHALLENGES;
        const def = defs.find((d) => d.id === id);
        if (!def) return;
        item.claimed = true;
        set({ [key]: list });
        get().addXp(def.xpReward, def.title);
        get().addCoins(def.coinReward);
      },

      buyItem: (itemId) => {
        const item = SHOP_ITEMS.find((i) => i.id === itemId);
        const { player } = get();
        if (!item || !player) return false;
        if (player.inventory.includes(itemId)) return false;
        if (!get().spendCoins(item.price)) return false;
        set({
          player: {
            ...get().player!,
            inventory: [...get().player!.inventory, itemId],
          },
        });
        get().pushActivity({ type: "shop", message: `Purchased ${item.name}` });
        get().checkAchievements();
        return true;
      },

      equipItem: (itemId) => {
        const item = SHOP_ITEMS.find((i) => i.id === itemId);
        const { player } = get();
        if (!item || !player || !player.inventory.includes(itemId)) return;
        if (item.category === "avatar") {
          set({ player: { ...player, avatarId: itemId } });
          return;
        }
        if (item.category === "booster" || item.category === "emote") return;
        const slotMap: Record<string, keyof PlayerProfile["equipped"]> = {
          boots: "boots",
          gloves: "gloves",
          ball: "ball",
          jersey: "jersey",
          stadium: "stadiumTheme",
          celebration: "celebration",
          title: "title",
          trail: "trail",
          frame: "frame",
        };
        const slot = slotMap[item.category];
        if (!slot) return;
        set({
          player: {
            ...player,
            equipped: { ...player.equipped, [slot]: itemId },
          },
        });
      },

      updateSettings: (partial) => {
        const cur = get().settings;
        set({
          settings: {
            ...cur,
            ...partial,
            accessibility: { ...cur.accessibility, ...partial.accessibility },
            audio: { ...cur.audio, ...partial.audio },
            controls: { ...cur.controls, ...partial.controls },
          },
        });
      },

      pushActivity: (item) => {
        set({
          activity: [
            { ...item, id: uid(), timestamp: new Date().toISOString() },
            ...get().activity,
          ].slice(0, 30),
        });
      },

      resetDailyWeeklyIfNeeded: () => {
        const daily = todayKey();
        const weekly = weekKey();
        const patch: Partial<GameState> = {};
        if (get().lastDailyReset !== daily) {
          patch.dailyChallenges = challengeList(DAILY_CHALLENGES);
          patch.lastDailyReset = daily;
        }
        if (get().lastWeeklyReset !== weekly) {
          patch.weeklyChallenges = challengeList(WEEKLY_CHALLENGES);
          patch.lastWeeklyReset = weekly;
        }
        if (Object.keys(patch).length) set(patch);
      },

      checkAchievements: () => {
        const state = get();
        const { player, matchStats, quizStats, trainingBests, achievements } = state;
        if (!player) return;

        const trainAttempts = trainingBests.reduce((s, t) => s + t.attempts, 0);
        const skillCount = trainingBests.filter((t) => t.drillId.startsWith("skill-")).length;
        const shopBought = Math.max(0, player.inventory.length - 8);

        const progressMap: Record<string, number> = {
          "first-goal": matchStats.goals,
          "goals-5": matchStats.goals,
          "goals-10": matchStats.goals,
          "goals-25": matchStats.goals,
          "goals-50": matchStats.goals,
          "goals-100": matchStats.goals,
          "goals-250": matchStats.goals,
          "goals-500": matchStats.goals,
          "hat-trick-1": matchStats.hatTricks,
          "hat-trick-5": matchStats.hatTricks,
          "hat-trick-10": matchStats.hatTricks,
          "first-win": matchStats.wins,
          "wins-5": matchStats.wins,
          "wins-10": matchStats.wins,
          "wins-25": matchStats.wins,
          "wins-50": matchStats.wins,
          "wins-100": matchStats.wins,
          "streak-3": matchStats.bestWinStreak,
          "streak-5": matchStats.bestWinStreak,
          "streak-10": matchStats.bestWinStreak,
          "clean-sheet-1": matchStats.cleanSheets,
          "clean-sheet-10": matchStats.cleanSheets,
          "clean-sheet-25": matchStats.cleanSheets,
          "motm-1": matchStats.motm,
          "motm-10": matchStats.motm,
          "draw-1": matchStats.draws,
          "matches-10": matchStats.played,
          "matches-50": matchStats.played,
          "matches-100": matchStats.played,
          "assist-1": matchStats.assists,
          "assist-10": matchStats.assists,
          "assist-25": matchStats.assists,
          "assist-50": matchStats.assists,
          "assist-100": matchStats.assists,
          "assist-250": matchStats.assists,
          "pass-100": matchStats.successfulPasses,
          "pass-500": matchStats.successfulPasses,
          "pass-1000": matchStats.successfulPasses,
          "pass-5000": matchStats.successfulPasses,
          "tackle-50": matchStats.tackles,
          "tackle-200": matchStats.tackles,
          "intercept-50": matchStats.interceptions,
          "intercept-200": matchStats.interceptions,
          "quiz-1": quizStats.answered,
          "quiz-10": quizStats.answered,
          "quiz-50": quizStats.answered,
          "quiz-100": quizStats.answered,
          "quiz-500": quizStats.answered,
          "quiz-perfect-5": quizStats.bestStreak,
          "quiz-perfect-10": quizStats.bestStreak,
          "quiz-perfect-25": quizStats.bestStreak,
          "quiz-elite": quizStats.byDifficulty.Elite.correct,
          "tactical-10": quizStats.answered,
          "tactical-50": quizStats.answered,
          "train-1": trainAttempts,
          "train-10": trainAttempts,
          "train-50": trainAttempts,
          "train-100": trainAttempts,
          "train-star-3": trainingBests.some((t) => t.bestStars >= 3) ? 1 : 0,
          "skill-1": skillCount,
          "skill-10": skillCount,
          "skill-25": skillCount,
          "level-2": player.level,
          "level-5": player.level,
          "level-10": player.level,
          "level-15": player.level,
          "level-20": player.level,
          "level-25": player.level,
          "level-30": player.level,
          "level-40": player.level,
          "level-50": player.level,
          "level-75": player.level,
          "level-100": player.level,
          legend: player.level >= 100 && matchStats.wins >= 100 ? 1 : 0,
          "xp-1000": player.xp,
          "xp-5000": player.xp,
          "xp-10000": player.xp,
          "xp-50000": player.xp,
          "coins-500": player.coins,
          "coins-2000": player.coins,
          "shop-1": shopBought,
          "shop-5": shopBought,
          "shop-15": shopBought,
          "daily-1": state.dailyChallenges.filter((c) => c.claimed).length,
          "daily-10": state.dailyChallenges.filter((c) => c.claimed).length,
          "weekly-1": state.weeklyChallenges.filter((c) => c.claimed).length,
          "weekly-5": state.weeklyChallenges.filter((c) => c.claimed).length,
          "ovr-70": player.overallRating,
          "ovr-80": player.overallRating,
          "ovr-85": player.overallRating,
          "ovr-90": player.overallRating,
          "pace-90": player.attributes.pace,
          "finish-90": player.attributes.finishing,
          "defend-90": player.attributes.defending,
          "pass-90": player.attributes.passing,
          "dribble-90": player.attributes.dribbling,
          profile: 1,
          welcome: 1,
          "night-owl":
            state.settings.timeOfDay === "Night" && matchStats.played > 0 ? 1 : 0,
          "rain-master":
            state.settings.weather === "Rain" && matchStats.played > 0 ? 1 : 0,
          "gk-save": player.position === "Goalkeeper" ? 1 : 0,
          "all-positions": Math.min(5, trainingBests.length > 0 ? 1 : 0),
          comeback: 0,
          "perfect-pass": 0,
          brace: matchStats.goals >= 2 ? 1 : 0,
          quad: 0,
        };

        const next = achievements.map((ap) => {
          const def = ACHIEVEMENTS.find((a) => a.id === ap.id);
          if (!def) return ap;
          const progress = progressMap[ap.id] ?? ap.progress;
          const unlocked = ap.unlocked || progress >= def.target;
          return {
            ...ap,
            progress,
            unlocked,
            unlockedAt:
              unlocked && !ap.unlocked ? new Date().toISOString() : ap.unlockedAt,
          };
        });

        const newly = next.filter((n, i) => n.unlocked && !achievements[i].unlocked);
        set({ achievements: next });
        for (const n of newly) {
          const def = ACHIEVEMENTS.find((a) => a.id === n.id);
          if (!def) continue;
          // Direct XP/coins to avoid recursive achievement checks looping
          const p = get().player;
          if (!p) continue;
          set({
            player: {
              ...p,
              xp: p.xp + def.xpReward,
              coins: p.coins + def.coinReward,
              level: levelFromXp(p.xp + def.xpReward),
            },
          });
          get().pushActivity({
            type: "achievement",
            message: `Achievement unlocked: ${def.name} (+${def.xpReward} XP)`,
          });
        }
      },

      applyCloudSave: (save) => {
        set({
          player: save.player ?? null,
          achievements: save.achievements ?? achievementProgressList(),
          dailyChallenges: save.dailyChallenges ?? challengeList(DAILY_CHALLENGES),
          weeklyChallenges: save.weeklyChallenges ?? challengeList(WEEKLY_CHALLENGES),
          trainingBests: save.trainingBests ?? [],
          quizStats: save.quizStats ?? emptyQuizStats(),
          matchStats: save.matchStats ?? emptyMatchStats(),
          activity: save.activity ?? [],
          xpHistory: save.xpHistory ?? [],
          settings: save.settings ?? DEFAULT_SETTINGS,
          featureUnlocks: save.featureUnlocks ?? unlockFeaturesForLevel(save.player?.level ?? 1),
          lastDailyReset: save.lastDailyReset ?? todayKey(),
          lastWeeklyReset: save.lastWeeklyReset ?? weekKey(),
        });
        get().resetDailyWeeklyIfNeeded();
        get().checkAchievements();
      },

      linkPlayerAccount: ({ authUid, email, username }) => {
        const player = get().player;
        if (!player) return;
        set({
          player: {
            ...player,
            authUid,
            email,
            username,
          },
        });
      },

      exportSaveSlice: () => {
        const s = get();
        return {
          player: s.player,
          achievements: s.achievements,
          dailyChallenges: s.dailyChallenges,
          weeklyChallenges: s.weeklyChallenges,
          trainingBests: s.trainingBests,
          quizStats: s.quizStats,
          matchStats: s.matchStats,
          activity: s.activity,
          xpHistory: s.xpHistory,
          settings: s.settings,
          featureUnlocks: s.featureUnlocks,
          lastDailyReset: s.lastDailyReset,
          lastWeeklyReset: s.lastWeeklyReset,
        };
      },
    }),
    {
      name: SAVE_KEY,
      storage: createJSONStorage(() => {
        if (typeof window === "undefined") {
          return {
            getItem: () => null,
            setItem: () => undefined,
            removeItem: () => undefined,
          };
        }
        // Debounce writes — rapid XP ticks were janking the main thread
        let timer: number | null = null;
        let pending: string | null = null;
        return {
          getItem: (name) => localStorage.getItem(name),
          setItem: (name, value) => {
            pending = value;
            if (timer != null) return;
            timer = window.setTimeout(() => {
              timer = null;
              if (pending != null) localStorage.setItem(name, pending);
              pending = null;
            }, 600);
          },
          removeItem: (name) => localStorage.removeItem(name),
        };
      }),
      partialize: (s) => ({
        player: s.player,
        achievements: s.achievements,
        dailyChallenges: s.dailyChallenges,
        weeklyChallenges: s.weeklyChallenges,
        trainingBests: s.trainingBests,
        quizStats: s.quizStats,
        matchStats: s.matchStats,
        activity: s.activity.slice(0, 30),
        xpHistory: s.xpHistory.slice(-40),
        settings: s.settings,
        featureUnlocks: s.featureUnlocks,
        lastDailyReset: s.lastDailyReset,
        lastWeeklyReset: s.lastWeeklyReset,
      }),
      onRehydrateStorage: () => (state) => {
        state?.hydrate();
      },
    }
  )
);
