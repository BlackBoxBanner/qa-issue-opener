import { redirect } from "next/navigation";
import { backlogListSearchString } from "@/lib/backlog-list-where";
import { getDefaultProject } from "@/lib/workspace";

type SearchParams = Promise<{
  status?: string;
  kind?: string;
  epic?: string;
}>;

export default async function BacklogIndexPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const project = await getDefaultProject();
  const sp = await searchParams;
  redirect(`/projects/${project.id}/backlog${backlogListSearchString(sp)}`);
}
