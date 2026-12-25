import type { AppRole } from "@/lib/types";

export const PROJECT_SECTIONS = [
  "tickets",
  "backlog",
  "sprints",
  "board",
  "releases",
  "test_cases",
  "progress",
] as const;

export type ProjectSection = (typeof PROJECT_SECTIONS)[number];

export const PROJECT_ROLE_VALUES = [
  "QA",
  "DEVELOPER",
  "PM",
  "MANAGEMENT",
] as const satisfies readonly AppRole[];

export type ProjectRole = (typeof PROJECT_ROLE_VALUES)[number];

export function isProjectSection(value: string): value is ProjectSection {
  return (PROJECT_SECTIONS as readonly string[]).includes(value);
}

export function isProjectRole(value: string): value is ProjectRole {
  return (PROJECT_ROLE_VALUES as readonly string[]).includes(value);
}

export function defaultVisibleSectionsForRole(
  role: AppRole,
): ProjectSection[] {
  if (role === "ADMIN" || role === "PM") {
    return [...PROJECT_SECTIONS];
  }
  return PROJECT_SECTIONS.filter((section) => section !== "progress");
}

export function normalizeVisibleSections(
  sections: readonly string[] | null | undefined,
  fallbackRole: AppRole,
): ProjectSection[] {
  if (!sections) return defaultVisibleSectionsForRole(fallbackRole);
  const valid = [...new Set(sections.filter(isProjectSection))];
  return valid;
}

export type ProjectAccess = {
  projectId: string;
  isAdmin: boolean;
  effectiveRole: AppRole;
  customRoleName: string;
  visibleSections: ProjectSection[];
};

export function resolveProjectAccessFromMembership(input: {
  userRole: AppRole;
  projectId: string;
  membership: {
    role: string;
    customRoleName: string;
    visibleSections: string[];
  } | null;
}): ProjectAccess | null {
  if (input.userRole === "ADMIN") {
    return {
      projectId: input.projectId,
      isAdmin: true,
      effectiveRole: "ADMIN",
      customRoleName: input.membership?.customRoleName?.trim() ?? "",
      visibleSections: [...PROJECT_SECTIONS],
    };
  }
  if (!input.membership) {
    return null;
  }
  const effectiveRole: AppRole = isProjectRole(input.membership.role)
    ? input.membership.role
    : "DEVELOPER";
  return {
    projectId: input.projectId,
    isAdmin: false,
    effectiveRole,
    customRoleName: input.membership.customRoleName.trim(),
    visibleSections: normalizeVisibleSections(
      input.membership.visibleSections,
      effectiveRole,
    ),
  };
}

export function canViewProjectSection(
  access: Pick<ProjectAccess, "isAdmin" | "visibleSections">,
  section: ProjectSection,
): boolean {
  if (access.isAdmin) return true;
  return access.visibleSections.includes(section);
}
