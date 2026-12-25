import { prisma } from "@/lib/db";
import { isIssueCode, normalizeIssueLookupValue } from "@/lib/issue-code";

async function findIssueIdByCodeOrId(raw: string): Promise<string | null> {
  if (isIssueCode(raw)) {
    const code = normalizeIssueLookupValue(raw)!;
    const byCode = await prisma.issue.findUnique({
      where: { code },
      select: { id: true },
    });
    return byCode?.id ?? null;
  }

  const byId = await prisma.issue.findUnique({
    where: { id: raw },
    select: { id: true },
  });
  return byId?.id ?? null;
}

async function findBacklogLink(raw: string): Promise<{
  id: string;
  issueId: string | null;
} | null> {
  if (isIssueCode(raw)) {
    const code = normalizeIssueLookupValue(raw)!;
    return prisma.backlogItem.findUnique({
      where: { code },
      select: { id: true, issueId: true },
    });
  }

  const byId = await prisma.backlogItem.findUnique({
    where: { id: raw },
    select: { id: true, issueId: true },
  });
  if (byId) return byId;

  return prisma.backlogItem.findUnique({
    where: { issueId: raw },
    select: { id: true, issueId: true },
  });
}

/**
 * Accept a cuid or a short issue code and return the Issue cuid.
 * Letter-block codes are case-sensitive (a001 ≠ A001).
 * The iss-NNNN form is stored lowercase and looked up case-insensitively.
 * Compatibility: if the Issue row is gone, resolve via BacklogItem.issueId.
 */
export async function resolveIssueId(
  idOrCode: string,
): Promise<string | null> {
  const raw = normalizeIssueLookupValue(idOrCode);
  if (!raw) return null;

  const issueId = await findIssueIdByCodeOrId(raw);
  if (issueId) return issueId;

  const backlog = await findBacklogLink(raw);
  return backlog?.issueId ?? null;
}

/**
 * Resolve a BacklogItem by public code, backlog id, or linked Issue id.
 * Legacy issue codes stay valid after the Issue → BUG migration (PMS-BL-010).
 */
export async function resolveBacklogItemId(
  idOrCode: string,
): Promise<string | null> {
  const raw = normalizeIssueLookupValue(idOrCode);
  if (!raw) return null;
  const backlog = await findBacklogLink(raw);
  return backlog?.id ?? null;
}
