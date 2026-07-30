import { NextResponse } from "next/server";
import { publicUser, userFromToken } from "@/lib/serverAccounts";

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
  return NextResponse.json({ profile: publicUser(user) });
}
