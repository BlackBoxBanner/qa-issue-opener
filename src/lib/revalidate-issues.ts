import { revalidatePath, revalidateTag } from "next/cache";

/** Bust dashboard aggregates after issue create / status / assignee changes. */
export function revalidateIssueCaches() {
  revalidateTag("dashboard-stats", "max");
  revalidatePath("/dashboard");
  revalidatePath("/issues");
}
