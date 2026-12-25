import { redirect } from "next/navigation";
import { getDefaultProject } from "@/lib/workspace";

export default async function BoardIndexPage() {
  const project = await getDefaultProject();
  redirect(`/projects/${project.id}/board`);
}
