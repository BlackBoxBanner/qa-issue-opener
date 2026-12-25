import { revalidatePath, revalidateTag } from "next/cache";

/** Bust dashboard, report, and PMS aggregates after state mutations. */
export function revalidateIssueCaches() {
  revalidateTag("dashboard-stats", "max");
  revalidateTag("qa-report-stats", "max");
  revalidateTag("workspace-progress-stats", "max");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  revalidatePath("/progress");
  revalidatePath("/issues");
  revalidatePath("/backlog");
  revalidatePath("/sprints");
  revalidatePath("/board");
  revalidatePath("/releases");
  revalidatePath("/tickets");
  revalidatePath("/projects");
}

export function revalidateTestCaseCaches() {
  revalidatePath("/test-cases");
  revalidatePath("/projects/[id]/test-cases", "page");
}
