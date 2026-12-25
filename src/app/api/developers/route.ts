import { NextResponse } from "next/server";
import { getActiveDevelopers } from "@/lib/developers";
import { requireSession } from "@/lib/session";

export async function GET() {
  try {
    await requireSession();
    const developers = await getActiveDevelopers();
    return NextResponse.json(
      { developers },
      {
        headers: {
          "Cache-Control": "private, max-age=60, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load developers" }, { status: 500 });
  }
}
