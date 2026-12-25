import { redirect } from "next/navigation";
import { getDefaultProject } from "@/lib/workspace";

export default async function ReleasesIndexPage() {
  const project = await getDefaultProject();
  redirect(`/projects/${project.id}/releases`);
}
