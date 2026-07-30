import { NextResponse } from "next/server";
import {
  loadSave,
  publicUser,
  upsertLeaderboard,
  userFromToken,
  writeSave,
  type CloudSave,
} from "@/lib/serverAccounts";

function bearer(req: Request) {
  const h = req.headers.get("authorization") || "";
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m?.[1] ?? null;
}

export async function GET(req: Request) {
  const user = userFromToken(bearer(req));
  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }
  return NextResponse.json({
    profile: publicUser(user),
    save: loadSave(user.id),
  });
}

export async function PUT(req: Request) {
  const user = userFromToken(bearer(req));
  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }
  try {
    const body = (await req.json()) as { save?: CloudSave };
    if (!body.save) {
      return NextResponse.json({ error: "Missing save" }, { status: 400 });
    }
    writeSave(user.id, body.save);

    const p = body.save.player;
    const match = body.save.matchStats;
    const quiz = body.save.quizStats;
    if (p) {
      upsertLeaderboard({
        uid: user.id,
        username: user.username,
        name: p.name,
        level: p.level,
        xp: p.xp,
        goals: match?.goals ?? 0,
        assists: match?.assists ?? 0,
        pass:
          !match || match.passes === 0
            ? 0
            : Math.round((match.successfulPasses / match.passes) * 100),
        streak: match?.bestWinStreak ?? 0,
        quiz:
          !quiz || quiz.answered === 0
            ? 0
            : Math.round((quiz.correct / quiz.answered) * 100),
      });
    }

    return NextResponse.json({ ok: true, profile: publicUser(user) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Save failed" },
      { status: 400 }
    );
  }
}
