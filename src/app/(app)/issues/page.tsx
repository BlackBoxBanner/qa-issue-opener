import { redirect } from "next/navigation";
import { backlogListSearchString } from "@/lib/backlog-list-where";

type SearchParams = Promise<{
  status?: string;
  kind?: string;
  epic?: string;
}>;

/** Legacy issues list → master backlog (PMS-BRD-004). */
export default async function IssuesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  redirect(`/backlog${backlogListSearchString(sp)}`);
}
