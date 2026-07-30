export type AuthProfile = {
  uid: string;
  email: string;
  username: string;
};

export type CloudSave = {
  player?: unknown;
  achievements?: unknown;
  dailyChallenges?: unknown;
  weeklyChallenges?: unknown;
  trainingBests?: unknown;
  quizStats?: unknown;
  matchStats?: unknown;
  activity?: unknown;
  xpHistory?: unknown;
  settings?: unknown;
  featureUnlocks?: unknown;
  lastDailyReset?: unknown;
  lastWeeklyReset?: unknown;
};

const TOKEN_KEY = "soccer-xp-auth-token";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidUsername(username: string) {
  return /^[a-zA-Z0-9_]{3,20}$/.test(username.trim());
}

async function api<T>(
  url: string,
  init?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      return { ok: false, error: data.error || `Request failed (${res.status})` };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Network error — is the server running?" };
  }
}

function authHeaders(): HeadersInit {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function signUpAccount(input: {
  email: string;
  password: string;
  username: string;
}): Promise<AuthProfile> {
  const result = await api<{ token: string; profile: AuthProfile }>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!result.ok) throw new Error(result.error);
  setAuthToken(result.data.token);
  return result.data.profile;
}

export async function signInAccount(input: {
  emailOrUsername: string;
  password: string;
}): Promise<AuthProfile> {
  const result = await api<{ token: string; profile: AuthProfile }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!result.ok) throw new Error(result.error);
  setAuthToken(result.data.token);
  return result.data.profile;
}

export async function signOutAccount() {
  const token = getAuthToken();
  if (token) {
    await api("/api/auth/logout", {
      method: "POST",
      headers: authHeaders(),
    });
  }
  setAuthToken(null);
}

export async function loadSessionProfile(): Promise<AuthProfile | null> {
  const token = getAuthToken();
  if (!token) return null;
  const result = await api<{ profile: AuthProfile }>("/api/auth/me", {
    method: "GET",
    headers: authHeaders(),
  });
  if (!result.ok) {
    setAuthToken(null);
    return null;
  }
  return result.data.profile;
}

export async function loadCloudSave(): Promise<CloudSave | null> {
  const token = getAuthToken();
  if (!token) return null;
  const result = await api<{ save: CloudSave | null }>("/api/save", {
    method: "GET",
    headers: authHeaders(),
  });
  if (!result.ok) return null;
  return result.data.save;
}

export async function saveCloudSave(state: CloudSave): Promise<void> {
  const token = getAuthToken();
  if (!token) return;
  await api("/api/save", {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ save: state }),
  });
}

export async function fetchLeaderboard(): Promise<
  Array<{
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
  }>
> {
  const result = await api<{ rows: Array<{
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
  }> }>("/api/leaderboard");
  if (!result.ok) return [];
  return result.data.rows || [];
}
