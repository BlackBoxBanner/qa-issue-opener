import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { ServiceError } from "@/lib/services/errors";
import { listTasks } from "@/lib/services/tasks";

export async function GET(req: Request) {
  try {
    await requireSession();
    const { searchParams } = new URL(req.url);
    const kindParam = searchParams.get("kind");
    const kind =
      kindParam === "PBI" || kindParam === "BUG" ? kindParam : undefined;
    const result = await listTasks({
      projectId: searchParams.get("project") ?? undefined,
      sprintId: searchParams.get("sprint") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      kind,
      ownerId: searchParams.get("owner") ?? undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Failed to list tasks" },
      { status: 500 },
    );
  }
}
