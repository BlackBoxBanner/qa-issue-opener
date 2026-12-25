import { redirect } from "next/navigation";
import { getDefaultProject } from "@/lib/workspace";

type SearchParams = Promise<{
  status?: string;
  suite?: string;
  priority?: string;
  platform?: string;
  q?: string;
  page?: string;
}>;

export default async function TestCasesIndexPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [project, sp] = await Promise.all([getDefaultProject(), searchParams]);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  redirect(
    qs
      ? `/projects/${project.id}/test-cases?${qs}`
      : `/projects/${project.id}/test-cases`,
  );
}
