import type {
  ControlBindings,
  ExperienceLevel,
  GameSettings,
  PlayerAttributes,
  Position,
  SoccerExperience,
} from "./types";

export const APP_NAME = "Soccer XP Academy";
export const SAVE_KEY = "soccer-xp-academy-v1";

export const LEVEL_BASE_XP = 500;
export const LEVEL_INCREMENT = 100;

/** XP needed to go from `level` to `level + 1` */
export function xpForLevel(level: number): number {
  if (level < 1) return 0;
  // L1→2: 500, L2→3: 600, L3→4: 700, L4→5: 800 ...
  // Cumulative: 0, 500, 1100, 1800 matching prompt
  return LEVEL_BASE_XP + (level - 1) * LEVEL_INCREMENT;
}

export function totalXpForLevel(level: number): number {
  let total = 0;
  for (let i = 1; i < level; i++) total += xpForLevel(i);
  return total;
}

export function levelFromXp(xp: number): number {
  let level = 1;
  let remaining = xp;
  while (remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level++;
    if (level > 200) break;
  }
  return level;
}

export function xpProgressInLevel(xp: number): { current: number; needed: number; pct: number } {
  const level = levelFromXp(xp);
  const into = xp - totalXpForLevel(level);
  const needed = xpForLevel(level);
  return { current: into, needed, pct: Math.min(100, (into / needed) * 100) };
}

export const POSITIONS: Position[] = [
  "Goalkeeper",
  "Center Back",
  "Fullback",
  "Wing Back",
  "Defensive Midfielder",
  "Central Midfielder",
  "Attacking Midfielder",
  "Winger",
  "Striker",
];

export const POSITION_SHORT: Record<Position, string> = {
  Goalkeeper: "GK",
  "Center Back": "CB",
  Fullback: "FB",
  "Wing Back": "WB",
  "Defensive Midfielder": "CDM",
  "Central Midfielder": "CM",
  "Attacking Midfielder": "CAM",
  Winger: "W",
  Striker: "ST",
};

export const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  "Beginner",
  "Intermediate",
  "Advanced",
  "Competitive",
  "Elite",
];

export const SOCCER_EXPERIENCE: SoccerExperience[] = [
  "Never Played",
  "Less than 1 Year",
  "1-3 Years",
  "4-7 Years",
  "8+ Years",
];

const BASE_BY_LEVEL: Record<ExperienceLevel, number> = {
  Beginner: 45,
  Intermediate: 55,
  Advanced: 65,
  Competitive: 72,
  Elite: 78,
};

const POSITION_BOOSTS: Record<Position, Partial<PlayerAttributes>> = {
  Goalkeeper: {
    positioning: 12,
    jumping: 10,
    composure: 8,
    leadership: 6,
    strength: 4,
  },
  "Center Back": {
    defending: 12,
    heading: 10,
    standingTackle: 10,
    interceptions: 8,
    strength: 8,
    longPassing: 4,
  },
  Fullback: {
    stamina: 10,
    crossing: 8,
    defending: 6,
    acceleration: 6,
    standingTackle: 5,
  },
  "Wing Back": {
    stamina: 12,
    crossing: 10,
    acceleration: 8,
    pace: 6,
    dribbling: 4,
  },
  "Defensive Midfielder": {
    interceptions: 12,
    shortPassing: 8,
    standingTackle: 8,
    stamina: 8,
    vision: 6,
    positioning: 6,
  },
  "Central Midfielder": {
    shortPassing: 12,
    vision: 10,
    longPassing: 8,
    stamina: 8,
    ballControl: 6,
  },
  "Attacking Midfielder": {
    vision: 12,
    shortPassing: 10,
    dribbling: 8,
    finishing: 6,
    curve: 6,
  },
  Winger: {
    pace: 12,
    acceleration: 12,
    dribbling: 10,
    crossing: 10,
    agility: 8,
  },
  Striker: {
    finishing: 14,
    shotPower: 10,
    positioning: 10,
    heading: 8,
    composure: 8,
    acceleration: 4,
  },
};

function clampAttr(n: number): number {
  return Math.max(30, Math.min(99, Math.round(n)));
}

export function generateAttributes(
  level: ExperienceLevel,
  position: Position
): PlayerAttributes {
  const base = BASE_BY_LEVEL[level];
  const boost = POSITION_BOOSTS[position];
  const jitter = () => Math.floor(Math.random() * 7) - 3;

  const attrs: PlayerAttributes = {
    pace: clampAttr(base + jitter()),
    acceleration: clampAttr(base + jitter()),
    sprintSpeed: clampAttr(base + jitter()),
    shooting: clampAttr(base + jitter()),
    finishing: clampAttr(base + jitter()),
    shotPower: clampAttr(base + jitter()),
    longShots: clampAttr(base + jitter()),
    passing: clampAttr(base + jitter()),
    shortPassing: clampAttr(base + jitter()),
    longPassing: clampAttr(base + jitter()),
    vision: clampAttr(base + jitter()),
    crossing: clampAttr(base + jitter()),
    curve: clampAttr(base + jitter()),
    dribbling: clampAttr(base + jitter()),
    ballControl: clampAttr(base + jitter()),
    agility: clampAttr(base + jitter()),
    balance: clampAttr(base + jitter()),
    defending: clampAttr(base + jitter()),
    standingTackle: clampAttr(base + jitter()),
    slidingTackle: clampAttr(base + jitter()),
    interceptions: clampAttr(base + jitter()),
    heading: clampAttr(base + jitter()),
    physical: clampAttr(base + jitter()),
    strength: clampAttr(base + jitter()),
    jumping: clampAttr(base + jitter()),
    stamina: clampAttr(base + jitter()),
    composure: clampAttr(base + jitter()),
    leadership: clampAttr(base + jitter()),
    positioning: clampAttr(base + jitter()),
  };

  for (const [key, value] of Object.entries(boost)) {
    const k = key as keyof PlayerAttributes;
    attrs[k] = clampAttr(attrs[k] + (value ?? 0));
  }

  // Sync group averages
  attrs.pace = clampAttr((attrs.acceleration + attrs.sprintSpeed) / 2);
  attrs.shooting = clampAttr((attrs.finishing + attrs.shotPower + attrs.longShots) / 3);
  attrs.passing = clampAttr(
    (attrs.shortPassing + attrs.longPassing + attrs.vision + attrs.crossing) / 4
  );
  attrs.dribbling = clampAttr((attrs.ballControl + attrs.agility + attrs.balance) / 3);
  attrs.defending = clampAttr(
    (attrs.standingTackle + attrs.slidingTackle + attrs.interceptions + attrs.heading) / 4
  );
  attrs.physical = clampAttr((attrs.strength + attrs.jumping + attrs.stamina) / 3);

  return attrs;
}

export function calcOverall(attrs: PlayerAttributes, position: Position): number {
  const weights: Record<Position, (keyof PlayerAttributes)[]> = {
    Goalkeeper: ["positioning", "jumping", "composure", "strength", "agility"],
    "Center Back": ["defending", "heading", "strength", "standingTackle", "positioning"],
    Fullback: ["stamina", "crossing", "defending", "pace", "standingTackle"],
    "Wing Back": ["stamina", "crossing", "pace", "dribbling", "acceleration"],
    "Defensive Midfielder": [
      "interceptions",
      "shortPassing",
      "stamina",
      "standingTackle",
      "positioning",
    ],
    "Central Midfielder": ["shortPassing", "vision", "stamina", "ballControl", "longPassing"],
    "Attacking Midfielder": ["vision", "shortPassing", "dribbling", "finishing", "curve"],
    Winger: ["pace", "dribbling", "crossing", "acceleration", "agility"],
    Striker: ["finishing", "shotPower", "positioning", "heading", "composure"],
  };

  const keys = weights[position];
  const sum = keys.reduce((acc, k) => acc + attrs[k], 0);
  return clampAttr(sum / keys.length);
}

export const FEATURE_UNLOCKS: { level: number; id: string; label: string }[] = [
  { level: 1, id: "training", label: "Position Training" },
  { level: 1, id: "quiz", label: "Knowledge Tests" },
  { level: 2, id: "practice-match", label: "Practice Match 5v5" },
  { level: 3, id: "skill-challenges", label: "Skill Challenges" },
  { level: 4, id: "tactical-iq", label: "Tactical IQ" },
  { level: 5, id: "shop", label: "Academy Shop" },
  { level: 6, id: "daily", label: "Daily Challenges" },
  { level: 8, id: "leaderboards", label: "Leaderboards" },
  { level: 10, id: "weather", label: "Weather & Night Matches" },
  { level: 15, id: "boosters", label: "XP Boosters" },
  { level: 25, id: "11v11", label: "11v11 Matches (Coming Soon)" },
  { level: 50, id: "legend-arena", label: "Legend Arena" },
];

export const MATCH_REWARDS = {
  win: 300,
  draw: 150,
  loss: 75,
  goal: 50,
  assist: 30,
  successfulPass: 2,
  longPass: 5,
  tackle: 5,
  interception: 5,
  cleanSheet: 100,
  hatTrick: 100,
  motm: 150,
} as const;

export const DEFAULT_CONTROLS: ControlBindings = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  sprint: "ShiftLeft",
  skillMove: "Space",
  throughBall: "KeyQ",
  cross: "KeyE",
  lobPass: "KeyR",
  drivenPass: "KeyT",
  pressure: "KeyF",
  shield: "KeyC",
  lowDriven: "KeyX",
  chipShot: "KeyZ",
  callPass: "KeyV",
  teammateRun: "KeyB",
  slideTackle: "ControlLeft",
  switchPlayer: "Tab",
  gkRush: "KeyG",
  pause: "Escape",
  minimap: "KeyM",
  settings: "KeyP",
  inventory: "KeyI",
  matchStats: "KeyL",
  skipReplay: "Enter",
};

export const DEFAULT_SETTINGS: GameSettings = {
  accessibility: {
    colorblindMode: false,
    subtitles: true,
    textSize: "md",
    reducedMotion: false,
  },
  audio: {
    master: 0.8,
    music: 0.5,
    sfx: 0.7,
    muted: false,
  },
  controls: DEFAULT_CONTROLS,
  matchDifficulty: "Semi-Pro",
  weather: "Clear",
  timeOfDay: "Night",
};

export const COUNTRIES = [
  "United States",
  "England",
  "Brazil",
  "Argentina",
  "Spain",
  "Germany",
  "France",
  "Portugal",
  "Italy",
  "Netherlands",
  "Belgium",
  "Mexico",
  "Canada",
  "Japan",
  "South Korea",
  "Nigeria",
  "Ghana",
  "Senegal",
  "Morocco",
  "Australia",
  "Colombia",
  "Uruguay",
  "Chile",
  "Croatia",
  "Poland",
  "Sweden",
  "Denmark",
  "Norway",
  "Turkey",
  "Egypt",
];
