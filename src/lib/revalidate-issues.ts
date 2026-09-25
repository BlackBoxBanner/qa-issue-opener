import { revalidatePath, revalidateTag } from "next/cache";

/** Bust dashboard aggregates after issue create / status / assignee changes. */
export function revalidateIssueCaches() {
  revalidateTag("dashboard-stats", "max");
  revalidateTag("qa-report-stats", "max");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  revalidatePath("/issues");
  revalidatePath("/feature-requests");
}

export function revalidateFeatureRequestCaches() {
  revalidatePath("/feature-requests");
}
