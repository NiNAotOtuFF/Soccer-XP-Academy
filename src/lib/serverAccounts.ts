import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import type { GameState } from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");
const SAVES_DIR = path.join(DATA_DIR, "saves");
const LEADERBOARD_FILE = path.join(DATA_DIR, "leaderboard.json");

export type StoredUser = {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
};

type Session = {
  userId: string;
  expiresAt: number;
};

type LeaderboardRow = {
  uid: string;
  username: string;
  name: string;
  level: number;
  xp: number;
  goals: number;
  assists: number;
  pass: number;
  streak: number;
  quiz: number;
  updatedAt: string;
};

function ensureDataDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(SAVES_DIR)) mkdirSync(SAVES_DIR, { recursive: true });
  if (!existsSync(USERS_FILE)) writeFileSync(USERS_FILE, "[]", "utf8");
  if (!existsSync(SESSIONS_FILE)) writeFileSync(SESSIONS_FILE, "{}", "utf8");
  if (!existsSync(LEADERBOARD_FILE)) writeFileSync(LEADERBOARD_FILE, "[]", "utf8");
}

function readJson<T>(file: string, fallback: T): T {
  ensureDataDir();
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown) {
  ensureDataDir();
  writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizeUsername(username: string) {
  return username.trim().toLowerCase();
}

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString("hex");
}

function newId() {
  return randomBytes(16).toString("hex");
}

function newToken() {
  return randomBytes(32).toString("hex");
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidUsername(username: string) {
  return /^[a-zA-Z0-9_]{3,20}$/.test(username.trim());
}

export function listUsers(): StoredUser[] {
  return readJson<StoredUser[]>(USERS_FILE, []);
}

function saveUsers(users: StoredUser[]) {
  writeJson(USERS_FILE, users);
}

function readSessions(): Record<string, Session> {
  return readJson<Record<string, Session>>(SESSIONS_FILE, {});
}

function saveSessions(sessions: Record<string, Session>) {
  const now = Date.now();
  const cleaned: Record<string, Session> = {};
  for (const [token, s] of Object.entries(sessions)) {
    if (s.expiresAt > now) cleaned[token] = s;
  }
  writeJson(SESSIONS_FILE, cleaned);
}

export function createUser(input: {
  email: string;
  username: string;
  password: string;
}): StoredUser {
  const email = normalizeEmail(input.email);
  const username = input.username.trim();
  const key = normalizeUsername(username);

  if (!isValidEmail(email)) throw new Error("Enter a valid email address.");
  if (!isValidUsername(username)) {
    throw new Error("Username must be 3–20 letters, numbers, or underscores.");
  }
  if (input.password.length < 6) throw new Error("Password must be at least 6 characters.");

  const users = listUsers();
  if (users.some((u) => u.email === email)) throw new Error("That email is already registered.");
  if (users.some((u) => normalizeUsername(u.username) === key)) {
    throw new Error("That username is taken.");
  }

  const salt = randomBytes(16).toString("hex");
  const user: StoredUser = {
    id: newId(),
    email,
    username,
    salt,
    passwordHash: hashPassword(input.password, salt),
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  saveUsers(users);
  return user;
}

export function verifyLogin(emailOrUsername: string, password: string): StoredUser {
  const raw = emailOrUsername.trim();
  const users = listUsers();
  const user = raw.includes("@")
    ? users.find((u) => u.email === normalizeEmail(raw))
    : users.find((u) => normalizeUsername(u.username) === normalizeUsername(raw));

  if (!user) throw new Error("Wrong email/username or password.");

  const hash = hashPassword(password, user.salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(user.passwordHash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error("Wrong email/username or password.");
  }
  return user;
}

export function createSession(userId: string): string {
  const sessions = readSessions();
  const token = newToken();
  sessions[token] = {
    userId,
    expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days
  };
  saveSessions(sessions);
  return token;
}

export function destroySession(token: string | null | undefined) {
  if (!token) return;
  const sessions = readSessions();
  delete sessions[token];
  saveSessions(sessions);
}

export function userFromToken(token: string | null | undefined): StoredUser | null {
  if (!token) return null;
  const sessions = readSessions();
  const session = sessions[token];
  if (!session || session.expiresAt < Date.now()) {
    if (session) {
      delete sessions[token];
      saveSessions(sessions);
    }
    return null;
  }
  return listUsers().find((u) => u.id === session.userId) ?? null;
}

export function publicUser(user: StoredUser) {
  return {
    uid: user.id,
    email: user.email,
    username: user.username,
  };
}

export type CloudSave = Omit<Partial<GameState>, "hydrated">;

export function loadSave(userId: string): CloudSave | null {
  ensureDataDir();
  const file = path.join(SAVES_DIR, `${userId}.json`);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as CloudSave;
  } catch {
    return null;
  }
}

export function writeSave(userId: string, save: CloudSave) {
  ensureDataDir();
  const file = path.join(SAVES_DIR, `${userId}.json`);
  writeJson(file, { ...save, updatedAt: new Date().toISOString() });
}

export function upsertLeaderboard(row: Omit<LeaderboardRow, "updatedAt">) {
  const list = readJson<LeaderboardRow[]>(LEADERBOARD_FILE, []);
  const next: LeaderboardRow = { ...row, updatedAt: new Date().toISOString() };
  const idx = list.findIndex((r) => r.uid === row.uid);
  if (idx >= 0) list[idx] = next;
  else list.push(next);
  list.sort((a, b) => b.xp - a.xp);
  writeJson(LEADERBOARD_FILE, list.slice(0, 100));
}

export function getLeaderboard(limit = 40): LeaderboardRow[] {
  return readJson<LeaderboardRow[]>(LEADERBOARD_FILE, []).slice(0, limit);
}

/** Stable token fingerprint for logs (never log raw tokens) */
export function tokenFingerprint(token: string) {
  return createHash("sha256").update(token).digest("hex").slice(0, 8);
}
