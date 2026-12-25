"use client";

import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/locale-provider";

export type ProjectSwitcherOption = {
  id: string;
  key: string;
  name: string;
  status?: string;
};

export function ProjectSwitcher({
  projects,
  currentProjectId,
  section,
  className,
}: {
  projects: ProjectSwitcherOption[];
  currentProjectId: string;
  /** Route segment under /projects/[id] (e.g. "backlog", "sprints", "board", "releases"). */
  section?: "backlog" | "sprints" | "board" | "releases";
  className?: string;
}) {
  const t = useT();
  const router = useRouter();

  if (projects.length <= 1) return null;

  return (
    <Select
      value={currentProjectId}
      onValueChange={(nextId) => {
        const suffix = section ? `/${section}` : "";
        router.push(`/projects/${nextId}${suffix}`);
      }}
    >
      <SelectTrigger
        aria-label={t("projects.switcherLabel")}
        className={className ?? "h-8 w-[190px] text-[13px]"}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {projects.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            {p.key} · {p.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
