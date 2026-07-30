import { NextResponse } from "next/server";
import { createSession, publicUser, verifyLogin } from "@/lib/serverAccounts";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      emailOrUsername?: string;
      password?: string;
    };
    const user = verifyLogin(body.emailOrUsername || "", body.password || "");
    const token = createSession(user.id);
    return NextResponse.json({ token, profile: publicUser(user) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 400 }
    );
  }
}
