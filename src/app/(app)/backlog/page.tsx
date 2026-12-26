import { redirect } from "next/navigation";
import { backlogListSearchString } from "@/lib/backlog-list-where";
import { getDefaultProject } from "@/lib/workspace";

type SearchParams = Promise<{
  status?: string;
  kind?: string;
  planning?: string;
  severity?: string;
  assignee?: string;
  scope?: string;
  epic?: string;
  release?: string;
  q?: string;
  sort?: string;
  groupBy?: string;
  view?: string;
  laneBy?: string;
}>;

export default async function BacklogIndexPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [project, sp] = await Promise.all([getDefaultProject(), searchParams]);
  redirect(`/projects/${project.id}/backlog${backlogListSearchString(sp)}`);
}
