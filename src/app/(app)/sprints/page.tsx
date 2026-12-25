import { redirect } from "next/navigation";
import { getDefaultProject } from "@/lib/workspace";

export default async function SprintsIndexPage() {
  const project = await getDefaultProject();
  redirect(`/projects/${project.id}/sprints`);
}
