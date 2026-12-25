import { notFound, redirect } from "next/navigation";
import { resolveBacklogItemId } from "@/lib/resolve-issue-id";

/** Legacy issue detail → backlog item (same code after Issue → BUG migration). */
export default async function IssueRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const backlogId = await resolveBacklogItemId(id);
  if (!backlogId) notFound();
  redirect(`/backlog/${backlogId}`);
}
