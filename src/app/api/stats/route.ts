import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { getIssueStats } from "@/lib/services/issues";

export async function GET() {
  try {
    const user = await requireSession();
    const stats = await getIssueStats(user);
    return NextResponse.json(stats, {
      headers: {
        "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
      },
    });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load stats" }, { status: 500 });
  }
}
