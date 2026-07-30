import { NextResponse } from "next/server";
import { getLeaderboard } from "@/lib/serverAccounts";

export async function GET() {
  return NextResponse.json({ rows: getLeaderboard(40) });
}
