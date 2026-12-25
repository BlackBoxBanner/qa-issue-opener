import { revalidatePath, revalidateTag } from "next/cache";

/** Bust dashboard, report, and PMS aggregates after broad state mutations. */
export function revalidateIssueCaches() {
  revalidateTag("dashboard-stats", "max");
  revalidateTag("qa-report-stats", "max");
  revalidateTag("workspace-progress-stats", "max");
  revalidateTag("issue-stats", "max");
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

export function revalidateProjectNavCaches() {
  revalidateTag("projects", "max");
  revalidateTag("project-navs", "max");
}

export function revalidateUserCaches() {
  revalidateTag("users", "max");
  revalidateTag("project-navs", "max");
}

export function revalidateSettingsCaches() {
  revalidateTag("app-settings", "max");
  revalidateTag("workspace", "max");
}

export function revalidateTestCaseCaches() {
  revalidatePath("/test-cases");
  revalidatePath("/projects/[id]/test-cases", "page");
}
