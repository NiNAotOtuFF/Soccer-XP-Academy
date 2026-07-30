export type PreferredFoot = "Right" | "Left" | "Both";

export type SoccerExperience =
  | "Never Played"
  | "Less than 1 Year"
  | "1-3 Years"
  | "4-7 Years"
  | "8+ Years";

export type ExperienceLevel =
  | "Beginner"
  | "Intermediate"
  | "Advanced"
  | "Competitive"
  | "Elite";

export type Position =
  | "Goalkeeper"
  | "Center Back"
  | "Fullback"
  | "Wing Back"
  | "Defensive Midfielder"
  | "Central Midfielder"
  | "Attacking Midfielder"
  | "Winger"
  | "Striker";

export type QuizDifficulty = "Easy" | "Medium" | "Hard" | "Elite";

export interface PlayerAttributes {
  pace: number;
  acceleration: number;
  sprintSpeed: number;
  shooting: number;
  finishing: number;
  shotPower: number;
  longShots: number;
  passing: number;
  shortPassing: number;
  longPassing: number;
  vision: number;
  crossing: number;
  curve: number;
  dribbling: number;
  ballControl: number;
  agility: number;
  balance: number;
  defending: number;
  standingTackle: number;
  slidingTackle: number;
  interceptions: number;
  heading: number;
  physical: number;
  strength: number;
  jumping: number;
  stamina: number;
  composure: number;
  leadership: number;
  positioning: number;
}

export interface PlayerProfile {
  id: string;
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
  overallRating: number;
  xp: number;
  coins: number;
  level: number;
  attributes: PlayerAttributes;
  createdAt: string;
  avatarId: string;
  /** Linked cloud account (Firebase Auth uid) */
  authUid?: string;
  email?: string;
  username?: string;
  equipped: {
    boots?: string;
    gloves?: string;
    jersey?: string;
    ball?: string;
    stadiumTheme?: string;
    celebration?: string;
    title?: string;
    frame?: string;
    trail?: string;
  };
  inventory: string[];
}

export interface AchievementProgress {
  id: string;
  unlocked: boolean;
  progress: number;
  unlockedAt?: string;
}

export interface ChallengeProgress {
  id: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface TrainingBest {
  drillId: string;
  bestScore: number;
  bestStars: number;
  attempts: number;
  lastPlayed?: string;
}

export interface QuizStats {
  answered: number;
  correct: number;
  streak: number;
  bestStreak: number;
  byDifficulty: Record<QuizDifficulty, { answered: number; correct: number }>;
}

export interface MatchStats {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  hatTricks: number;
  passes: number;
  successfulPasses: number;
  tackles: number;
  interceptions: number;
  shots: number;
  shotsOnTarget: number;
  winStreak: number;
  bestWinStreak: number;
  motm: number;
}

export interface ActivityItem {
  id: string;
  type: "xp" | "achievement" | "match" | "training" | "quiz" | "shop" | "level";
  message: string;
  timestamp: string;
  meta?: Record<string, number | string>;
}

export interface XpHistoryPoint {
  date: string;
  xp: number;
}

export interface AccessibilitySettings {
  colorblindMode: boolean;
  subtitles: boolean;
  textSize: "sm" | "md" | "lg";
  reducedMotion: boolean;
}

export interface AudioSettings {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

export interface ControlBindings {
  up: string;
  down: string;
  left: string;
  right: string;
  sprint: string;
  skillMove: string;
  throughBall: string;
  cross: string;
  lobPass: string;
  drivenPass: string;
  pressure: string;
  shield: string;
  lowDriven: string;
  chipShot: string;
  callPass: string;
  teammateRun: string;
  slideTackle: string;
  switchPlayer: string;
  gkRush: string;
  pause: string;
  minimap: string;
  settings: string;
  inventory: string;
  matchStats: string;
  skipReplay: string;
}

export interface GameSettings {
  accessibility: AccessibilitySettings;
  audio: AudioSettings;
  controls: ControlBindings;
  matchDifficulty: "Amateur" | "Semi-Pro" | "Professional" | "World Class" | "Legendary";
  weather: "Clear" | "Rain" | "Snow" | "Windy";
  timeOfDay: "Day" | "Night";
}

export interface GameState {
  player: PlayerProfile | null;
  achievements: AchievementProgress[];
  dailyChallenges: ChallengeProgress[];
  weeklyChallenges: ChallengeProgress[];
  trainingBests: TrainingBest[];
  quizStats: QuizStats;
  matchStats: MatchStats;
  activity: ActivityItem[];
  xpHistory: XpHistoryPoint[];
  settings: GameSettings;
  featureUnlocks: string[];
  lastDailyReset: string;
  lastWeeklyReset: string;
  hydrated: boolean;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  category:
    | "avatar"
    | "boots"
    | "gloves"
    | "ball"
    | "jersey"
    | "stadium"
    | "celebration"
    | "title"
    | "booster"
    | "trail"
    | "emote"
    | "frame";
  price: number;
  rarity: "Common" | "Rare" | "Epic" | "Legendary";
  icon: string;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  badge: string;
  xpReward: number;
  coinReward: number;
  target: number;
  category: string;
}

export interface QuizQuestion {
  id: string;
  position?: Position | "All";
  topic?: string;
  difficulty: QuizDifficulty;
  question: string;
  answers: string[];
  correctIndex: number;
  explanation: string;
  xp: number;
}

export interface DrillDef {
  id: string;
  position: Position;
  name: string;
  description: string;
  instructions: string[];
  durationSec: number;
  xpReward: number;
  attributeBoosts: Partial<PlayerAttributes>;
}
