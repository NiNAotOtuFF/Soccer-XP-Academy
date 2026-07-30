export interface ChallengeDef {
  id: string;
  title: string;
  description: string;
  target: number;
  xpReward: number;
  coinReward: number;
  metric:
    | "quizzes"
    | "trainMinutes"
    | "wins"
    | "goals"
    | "passingDrill"
    | "xp"
    | "trainAll"
    | "levelUp"
    | "tactical";
}

export const DAILY_CHALLENGES: ChallengeDef[] = [
  {
    id: "daily-quizzes-3",
    title: "Quiz Trio",
    description: "Complete 3 quizzes",
    target: 3,
    xpReward: 80,
    coinReward: 40,
    metric: "quizzes",
  },
  {
    id: "daily-train-15",
    title: "Train Hard",
    description: "Train 15 minutes",
    target: 15,
    xpReward: 100,
    coinReward: 50,
    metric: "trainMinutes",
  },
  {
    id: "daily-wins-2",
    title: "Double Win",
    description: "Win 2 matches",
    target: 2,
    xpReward: 150,
    coinReward: 75,
    metric: "wins",
  },
  {
    id: "daily-goals-5",
    title: "Five Spot",
    description: "Score 5 goals",
    target: 5,
    xpReward: 120,
    coinReward: 60,
    metric: "goals",
  },
  {
    id: "daily-pass-drill",
    title: "Passing Focus",
    description: "Complete a passing drill",
    target: 1,
    xpReward: 60,
    coinReward: 30,
    metric: "passingDrill",
  },
  {
    id: "daily-xp-1000",
    title: "XP Surge",
    description: "Earn 1000 XP",
    target: 1000,
    xpReward: 100,
    coinReward: 50,
    metric: "xp",
  },
];

export const WEEKLY_CHALLENGES: ChallengeDef[] = [
  {
    id: "weekly-wins-10",
    title: "Win Machine",
    description: "Win 10 games",
    target: 10,
    xpReward: 500,
    coinReward: 250,
    metric: "wins",
  },
  {
    id: "weekly-train-all",
    title: "Full Curriculum",
    description: "Finish every training drill for your position",
    target: 6,
    xpReward: 400,
    coinReward: 200,
    metric: "trainAll",
  },
  {
    id: "weekly-level",
    title: "Level Up",
    description: "Reach the next level",
    target: 1,
    xpReward: 300,
    coinReward: 150,
    metric: "levelUp",
  },
  {
    id: "weekly-quizzes-20",
    title: "Quiz Marathon",
    description: "Complete 20 quizzes",
    target: 20,
    xpReward: 350,
    coinReward: 175,
    metric: "quizzes",
  },
  {
    id: "weekly-goals-25",
    title: "Goal Rush",
    description: "Score 25 goals",
    target: 25,
    xpReward: 450,
    coinReward: 225,
    metric: "goals",
  },
  {
    id: "weekly-tactical",
    title: "Tactical Exams",
    description: "Complete 15 tactical tests",
    target: 15,
    xpReward: 350,
    coinReward: 175,
    metric: "tactical",
  },
];

export const SKILL_CHALLENGES = [
  { id: "pass-accuracy", name: "Passing Accuracy", description: "Line up the moving arrow with the small gate — 5 chances.", icon: "🎯", xp: 40 },
  { id: "moving-targets", name: "Moving Targets", description: "Hit the target as it alternates side-to-side and up-and-down — 5 chances.", icon: "🎪", xp: 45 },
  { id: "dribble-cones", name: "Dribble Cones", description: "Weave through cones, then shoot past a wood block covering 3/4 of the goal.", icon: "🚧", xp: 40 },
  { id: "reaction-lights", name: "Reaction Lights", description: "Light starts red at a random spot, turns green — hit as fast as you can.", icon: "🔴", xp: 35 },
  { id: "penalty-kicks", name: "Penalty Kicks", description: "5 spot kicks — aim direction then height, beat the keeper in the middle.", icon: "🥅", xp: 50 },
  { id: "free-kick", name: "Free Kick Challenge", description: "Draw your shot path with the mouse — over the wall from long range.", icon: "🧱", xp: 40 },
  { id: "tackling", name: "Tackling", description: "WASD + F once near the ball — face them clean, face left/right Ref's Decision, from behind foul.", icon: "🛡️", xp: 50 },
  { id: "crossbar", name: "Crossbar Challenge", description: "Hit the bar from distance.", icon: "➖", xp: 55 },
  { id: "volley", name: "Volley Challenge", description: "Time the dropping ball, then aim direction, height, and power past a strong keeper.", icon: "💥", xp: 50 },
  { id: "crossing", name: "Crossing Accuracy", description: "Find the striker zones from wide.", icon: "➡️", xp: 45 },
  { id: "heading", name: "Heading Challenge", description: "Redirect crosses on target.", icon: "🗣️", xp: 40 },
  { id: "juggling", name: "Juggling Timer", description: "Keep it up as long as possible.", icon: "⏱️", xp: 40 },
  { id: "wall-passing", name: "Wall Passing", description: "One-touch rhythms off the wall.", icon: "🧱", xp: 35 },
  { id: "keep-up", name: "Keep-Up Challenge", description: "Body and foot juggling combo.", icon: "🦵", xp: 40 },
  { id: "first-touch", name: "First Touch Challenge", description: "Kill awkward balls cleanly.", icon: "✨", xp: 45 },
  { id: "ball-control", name: "Ball Control Challenge", description: "Master close control patterns.", icon: "🌀", xp: 45 },
] as const;
