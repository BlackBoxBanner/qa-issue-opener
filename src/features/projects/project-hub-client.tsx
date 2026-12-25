"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarRange,
  Columns3,
  FileBarChart2,
  FileText,
  Inbox,
  Layers,
  Plus,
  Rocket,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { ProjectSubNav } from "@/components/project-sub-nav";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/locale-provider";
import { roleLabel, mapApiError } from "@/i18n/labels";
import {
  canViewProjectSection,
  defaultVisibleSectionsForRole,
  PROJECT_ROLE_VALUES,
  PROJECT_SECTIONS,
  type ProjectAccess,
  type ProjectRole,
  type ProjectSection,
} from "@/lib/project-access";
import type { ProjectMemberView } from "@/lib/services/projects";
import type { ProjectSummaryItem } from "./projects-list-client";

type MemberDraft = {
  role: ProjectRole;
  customRoleName: string;
  visibleSections: ProjectSection[];
};

const SECTION_LABEL_KEY: Record<ProjectSection, string> = {
  tickets: "nav.tickets",
  backlog: "nav.backlog",
  sprints: "nav.sprints",
  board: "nav.board",
  releases: "nav.releases",
  test_cases: "nav.testCases",
  progress: "nav.progress",
};

function initialDrafts(
  members: ProjectMemberView[],
): Record<string, MemberDraft> {
  const map: Record<string, MemberDraft> = {};
  for (const member of members) {
    const baseRole: ProjectRole =
      member.projectRole &&
      (PROJECT_ROLE_VALUES as readonly string[]).includes(member.projectRole)
        ? (member.projectRole as ProjectRole)
        : "DEVELOPER";
    map[member.id] = {
      role: baseRole,
      customRoleName: member.customRoleName ?? "",
      visibleSections:
        member.visibleSections ?? defaultVisibleSectionsForRole(baseRole),
    };
  }
  return map;
}

export function ProjectHubClient({
  project,
  access,
  members = [],
  availableUsers = [],
  canManage,
  showProgress,
}: {
  project: ProjectSummaryItem;
  access?: ProjectAccess;
  members?: ProjectMemberView[];
  availableUsers?: ProjectMemberView[];
  canManage: boolean;
  showProgress: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [editingTeam, setEditingTeam] = useState(false);
  const [teamQuery, setTeamQuery] = useState("");
  const [drafts, setDrafts] = useState<Record<string, MemberDraft>>(() =>
    initialDrafts(members),
  );
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const canSee = (section: ProjectSection) =>
    !access || canViewProjectSection(access, section);

  const flowSteps = [
    ...(canSee("tickets")
      ? [
          {
            step: 1,
            href: `/tickets?project=${project.id}`,
            label: t("nav.tickets"),
            hint: t("projects.stepTicketsHint"),
            count: `${project.counts.openTickets} ${t("projects.unitOpen")}`,
            icon: Inbox,
          },
        ]
      : []),
    ...(canSee("backlog")
      ? [
          {
            step: 2,
            href: `/projects/${project.id}/backlog`,
            label: t("nav.backlog"),
            hint: t("projects.stepBacklogHint"),
            count: `${project.counts.backlogItems} ${t("projects.unitItems")}`,
            icon: Layers,
          },
        ]
      : []),
    ...(canSee("sprints")
      ? [
          {
            step: 3,
            href: `/projects/${project.id}/sprints`,
            label: t("nav.sprints"),
            hint: t("projects.stepSprintsHint"),
            count: `${project.counts.sprints} ${t("projects.unitTotal")}`,
            icon: CalendarRange,
          },
        ]
      : []),
    ...(canSee("board")
      ? [
          {
            step: 4,
            href: `/projects/${project.id}/board`,
            label: t("nav.board"),
            hint: t("projects.stepBoardHint"),
            count: project.activeSprint ? project.activeSprint.name : null,
            icon: Columns3,
          },
        ]
      : []),
    ...(canSee("releases")
      ? [
          {
            step: 5,
            href: `/projects/${project.id}/releases`,
            label: t("nav.releases"),
            hint: t("projects.stepReleasesHint"),
            count: `${project.counts.releases} ${t("projects.unitTotal")}`,
            icon: Rocket,
          },
        ]
      : []),
  ];

  const supportingLinks = [
    ...(canSee("backlog")
      ? [
          {
            href: `/projects/${project.id}/requirements`,
            label: t("requirements.title"),
            hint: t("projects.toolRequirementsHint"),
            icon: FileText,
          },
        ]
      : []),
    ...(showProgress && canSee("progress")
      ? [
          {
            href: `/progress?project=${project.id}`,
            label: t("nav.progress"),
            hint: t("projects.toolProgressHint"),
            icon: FileBarChart2,
          },
        ]
      : []),
  ];

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.projectNotFound"),
            t,
          ),
        );
        return;
      }
      toast.success(t("toasts.projectUpdated"));
      setEditing(false);
      router.refresh();
    } catch {
      setError(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  async function onToggleStatus(nextStatus: "ACTIVE" | "ARCHIVED") {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      setArchiveOpen(false);
      if (!res.ok) {
        setError(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.projectNotFound"),
            t,
          ),
        );
        return;
      }
      toast.success(
        nextStatus === "ARCHIVED"
          ? t("toasts.projectArchived")
          : t("toasts.projectUpdated"),
      );
      router.refresh();
    } catch {
      setArchiveOpen(false);
      setError(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  function onToggleTeamEdit() {
    setDrafts(initialDrafts(members));
    setTeamQuery("");
    setEditingTeam((prev) => !prev);
  }

  function toggleMember(person: ProjectMemberView) {
    setDrafts((prev) => {
      if (person.id in prev) {
        const next = { ...prev };
        delete next[person.id];
        return next;
      }
      const defaultRole: ProjectRole = (
        PROJECT_ROLE_VALUES as readonly string[]
      ).includes(person.role)
        ? (person.role as ProjectRole)
        : "DEVELOPER";
      return {
        ...prev,
        [person.id]: {
          role: defaultRole,
          customRoleName: "",
          visibleSections: defaultVisibleSectionsForRole(defaultRole),
        },
      };
    });
  }

  function updateMemberDraft(
    userId: string,
    patch: Partial<MemberDraft>,
  ) {
    setDrafts((prev) => {
      const current = prev[userId];
      if (!current) return prev;
      return { ...prev, [userId]: { ...current, ...patch } };
    });
  }

  function toggleSection(userId: string, section: ProjectSection) {
    setDrafts((prev) => {
      const current = prev[userId];
      if (!current) return prev;
      const has = current.visibleSections.includes(section);
      return {
        ...prev,
        [userId]: {
          ...current,
          visibleSections: has
            ? current.visibleSections.filter((s) => s !== section)
            : [...current.visibleSections, section],
        },
      };
    });
  }

  async function onSaveTeam(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const payload = Object.entries(drafts).map(([userId, draft]) => ({
      userId,
      role: draft.role,
      customRoleName: draft.customRoleName.trim(),
      visibleSections: draft.visibleSections,
    }));
    try {
      const res = await fetch(`/api/projects/${project.id}/members`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ members: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.updateFailed"),
            t,
          ),
        );
        return;
      }
      toast.success(t("projects.teamUpdated"));
      setEditingTeam(false);
      router.refresh();
    } catch {
      setError(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { href: "/projects", label: t("nav.projects") },
          { label: `${project.key} · ${project.name}` },
        ]}
      />
      <PageHeader
        eyebrow={project.key}
        title={project.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge
              className={
                project.status === "ACTIVE"
                  ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
              }
            >
              {project.status === "ACTIVE"
                ? t("projects.statusActive")
                : t("projects.statusArchived")}
            </Badge>
            {project.description ? (
              <span className="text-[13px] text-[var(--muted)]">
                {project.description}
              </span>
            ) : null}
          </span>
        }
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={() => {
                  setError(null);
                  setName(project.name);
                  setDescription(project.description);
                  setEditing((v) => !v);
                }}
              >
                {editing ? t("common.cancel") : t("common.edit")}
              </Button>
              {project.status === "ACTIVE" ? (
                <Button
                  type="button"
                  variant="danger"
                  disabled={pending}
                  onClick={() => setArchiveOpen(true)}
                >
                  {t("projects.archive")}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={pending}
                  onClick={() => onToggleStatus("ACTIVE")}
                >
                  {t("projects.restore")}
                </Button>
              )}
            </div>
          ) : null
        }
      />

      <ProjectSubNav
        projectId={project.id}
        active="overview"
        showProgress={showProgress}
      />

      {project.status === "ARCHIVED" ? (
        <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[13px] text-[var(--muted)]">
          {t("projects.archivedBanner")}
        </section>
      ) : null}

      {editing && canManage ? (
        <form
          onSubmit={onSave}
          className="max-w-2xl space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="hub-project-name" required>
              {t("projects.fieldName")}
            </Label>
            <Input
              id="hub-project-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={80}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hub-project-description">
              {t("projects.fieldDescription")}
            </Label>
            <Textarea
              id="hub-project-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={2000}
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? t("common.saving") : t("common.saveChanges")}
          </Button>
        </form>
      ) : null}

      {error && !editing ? (
        <p role="alert" className="text-sm text-[var(--danger)]">
          {error}
        </p>
      ) : null}

      <section className="space-y-3">
        <div>
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("projects.flowTitle")}
          </h2>
          <p className="mt-0.5 text-[12px] text-[var(--muted)]">
            {t("projects.flowSubtitle")}
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-5">
          {flowSteps.map((item) => {
            const Icon = item.icon;
            return (
              <HoverPrefetchLink
                key={item.href}
                href={item.href}
                className="group flex flex-col justify-between gap-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-3.5 transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface)]"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--surface)] px-1.5 font-mono text-[11px] font-semibold text-[var(--muted)] group-hover:bg-[var(--primary-soft)] group-hover:text-[var(--primary)]">
                      {item.step}
                    </span>
                    <Icon
                      className="h-4 w-4 shrink-0 text-[var(--muted)] group-hover:text-[var(--primary)]"
                      aria-hidden
                    />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-[var(--ink)]">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-[12px] leading-snug text-[var(--muted)]">
                      {item.hint}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--muted)]">
                  <span className="truncate font-medium tabular-nums text-[var(--ink)]">
                    {item.count ?? "—"}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--primary)]"
                    aria-hidden
                  />
                </div>
              </HoverPrefetchLink>
            );
          })}
        </div>
      </section>

      {supportingLinks.length > 0 ? (
        <section className="space-y-2.5">
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("projects.toolsTitle")}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {supportingLinks.map((item) => {
              const Icon = item.icon;
              return (
                <HoverPrefetchLink
                  key={item.href}
                  href={item.href}
                  className="group flex items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-3.5 transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface)]"
                >
                  <span className="flex min-w-0 items-start gap-3">
                    <Icon
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted)] group-hover:text-[var(--primary)]"
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold text-[var(--ink)]">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-[12px] text-[var(--muted)]">
                        {item.hint}
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--primary)]"
                    aria-hidden
                  />
                </HoverPrefetchLink>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold text-[var(--ink)]">
              {t("projects.teamTitle", { count: members.length })}
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--muted)]">
              {t("projects.teamSubtitle")}
            </p>
          </div>
          {canManage ? (
            <Button
              type="button"
              size="sm"
              variant={editingTeam ? "secondary" : "outline"}
              disabled={pending}
              onClick={onToggleTeamEdit}
            >
              {editingTeam ? t("common.cancel") : t("projects.manageTeam")}
            </Button>
          ) : null}
        </div>

        {editingTeam && canManage ? (
          <form
            onSubmit={onSaveTeam}
            className="max-w-4xl space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              />
              <Input
                value={teamQuery}
                onChange={(e) => setTeamQuery(e.target.value)}
                aria-label={t("projects.searchUsersPlaceholder")}
                placeholder={t("projects.searchUsersPlaceholder")}
                className="h-9 bg-[var(--panel)] pl-9 text-[13px]"
              />
            </div>

            {(() => {
              const q = teamQuery.trim().toLowerCase();
              const matches = (p: ProjectMemberView) =>
                !q ||
                p.name.toLowerCase().includes(q) ||
                p.username.toLowerCase().includes(q);
              const selectedUsers = availableUsers.filter(
                (p) => Boolean(drafts[p.id]) && matches(p),
              );
              const unselectedUsers = availableUsers.filter(
                (p) => !drafts[p.id] && matches(p),
              );
              const selectedCount = Object.keys(drafts).length;

              return (
                <>
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                      {t("projects.selectedMembersLabel", {
                        count: selectedCount,
                      })}
                    </p>
                    {selectedUsers.length === 0 ? (
                      <p className="rounded-[var(--radius-panel)] border border-dashed border-[var(--border)] bg-[var(--panel)] px-3 py-4 text-center text-[13px] text-[var(--muted)]">
                        {t("projects.teamEmpty")}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {selectedUsers.map((person) => {
                          const draft = drafts[person.id]!;
                          return (
                            <div
                              key={person.id}
                              className="space-y-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-3"
                            >
                              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[11px] font-semibold text-[var(--primary)]">
                                    {person.name.slice(0, 1).toUpperCase()}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="truncate text-[13px] font-medium text-[var(--ink)]">
                                      {person.name}
                                    </p>
                                    <p className="truncate text-[11px] text-[var(--muted)]">
                                      @{person.username}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Select
                                    value={draft.role}
                                    onValueChange={(value) =>
                                      updateMemberDraft(person.id, {
                                        role: value as ProjectRole,
                                      })
                                    }
                                  >
                                    <SelectTrigger
                                      aria-label={t("projects.memberBaseRole")}
                                      className="h-8 w-36 bg-[var(--surface)] text-[12px] font-medium"
                                    >
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {PROJECT_ROLE_VALUES.map((r) => (
                                        <SelectItem key={r} value={r}>
                                          {roleLabel(r, t)}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                  <Input
                                    aria-label={t("projects.memberCustomRole")}
                                    value={draft.customRoleName}
                                    onChange={(e) =>
                                      updateMemberDraft(person.id, {
                                        customRoleName: e.target.value,
                                      })
                                    }
                                    placeholder={t(
                                      "projects.memberCustomRolePlaceholder",
                                    )}
                                    maxLength={40}
                                    className="h-8 w-44 text-[12px]"
                                  />
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8 shrink-0 text-[var(--muted)] hover:text-[var(--danger)]"
                                    aria-label={t("common.remove")}
                                    onClick={() => toggleMember(person)}
                                  >
                                    <X className="h-4 w-4" aria-hidden="true" />
                                  </Button>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-2.5">
                                <span className="mr-1 text-[11px] font-medium text-[var(--muted)]">
                                  {t("projects.memberVisibility")}:
                                </span>
                                {PROJECT_SECTIONS.map((section) => {
                                  const active =
                                    draft.visibleSections.includes(section);
                                  return (
                                    <button
                                      key={section}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() =>
                                        toggleSection(person.id, section)
                                      }
                                      className={
                                        active
                                          ? "rounded-full border border-[var(--primary)] bg-[var(--primary-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--primary)] transition-colors"
                                          : "rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
                                      }
                                    >
                                      {t(SECTION_LABEL_KEY[section])}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {unselectedUsers.length > 0 ? (
                    <div className="space-y-2 border-t border-[var(--border)] pt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                        {t("projects.addMembersLabel")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {unselectedUsers.map((person) => (
                          <button
                            key={person.id}
                            type="button"
                            onClick={() => toggleMember(person)}
                            className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)] py-1 pl-1.5 pr-3 text-[12px] text-[var(--ink)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]"
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[10px] font-semibold text-[var(--muted)]">
                              {person.name.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="font-medium">{person.name}</span>
                            <span className="text-[11px] text-[var(--muted)]">
                              @{person.username}
                            </span>
                            <Plus
                              className="h-3.5 w-3.5 text-[var(--muted)]"
                              aria-hidden="true"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              );
            })()}

            <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
              <Button type="submit" size="sm" disabled={pending}>
                {pending ? t("common.saving") : t("projects.saveTeam")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={pending}
                onClick={onToggleTeamEdit}
              >
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        ) : members.length === 0 ? (
          <p className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-4 py-3 text-[13px] text-[var(--muted)]">
            {t("projects.teamEmpty")}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {members.map((person) => (
              <div
                key={person.id}
                className="flex items-center gap-2 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-[13px]"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[11px] font-semibold text-[var(--primary)]">
                  {person.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="font-medium text-[var(--ink)]">
                  {person.name}
                </span>
                <Badge>
                  {person.customRoleName?.trim() ||
                    roleLabel(person.projectRole ?? person.role, t)}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={archiveOpen}
        title={t("projects.archiveConfirmTitle")}
        description={t("projects.archiveConfirmBody", { name: project.name })}
        confirmLabel={t("projects.archive")}
        cancelLabel={t("common.cancel")}
        danger
        pending={pending}
        onOpenChange={setArchiveOpen}
        onConfirm={() => onToggleStatus("ARCHIVED")}
      />
    </div>
  );
}
