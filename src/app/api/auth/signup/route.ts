import { NextResponse } from "next/server";
import {
  createSession,
  createUser,
  publicUser,
  verifyLogin,
} from "@/lib/serverAccounts";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      username?: string;
      password?: string;
    };
    const user = createUser({
      email: body.email || "",
      username: body.username || "",
      password: body.password || "",
    });
    const token = createSession(user.id);
    return NextResponse.json({ token, profile: publicUser(user) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Signup failed" },
      { status: 400 }
    );
  }
}
