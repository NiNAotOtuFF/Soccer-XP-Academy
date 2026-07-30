import { NextResponse } from "next/server";
import { destroySession } from "@/lib/serverAccounts";

function bearer(req: Request) {
  const h = req.headers.get("authorization") || "";
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m?.[1] ?? null;
}

export async function POST(req: Request) {
  destroySession(bearer(req));
  return NextResponse.json({ ok: true });
}
