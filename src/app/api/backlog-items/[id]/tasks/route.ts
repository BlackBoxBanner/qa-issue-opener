import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { ServiceError } from "@/lib/services/errors";
import { createBacklogTask, createBacklogTasks } from "@/lib/services/tasks";
import { taskBatchCreateSchema, taskCreateSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    if (
      typeof body === "object" &&
      body !== null &&
      Array.isArray((body as { tasks?: unknown }).tasks)
    ) {
      const parsed = taskBatchCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.flatten() },
          { status: 400 },
        );
      }
      const tasks = await createBacklogTasks(user, id, parsed.data.tasks);
      return NextResponse.json({ tasks });
    }
    const parsed = taskCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const task = await createBacklogTask(user, id, parsed.data);
    return NextResponse.json({ task });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Failed to create task" },
      { status: 500 },
    );
  }
}
