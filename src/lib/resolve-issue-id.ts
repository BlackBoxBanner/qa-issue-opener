import { prisma } from "@/lib/db";
import { isIssueCode } from "@/lib/issue-code";

/**
 * Accept a cuid or a short issue code and return the Issue cuid.
 * Letter-block codes are case-sensitive (a001 ≠ A001).
 * The iss-NNNN form is stored lowercase and looked up case-insensitively.
 */
export async function resolveIssueId(
  idOrCode: string,
): Promise<string | null> {
  const raw = idOrCode.trim();
  if (!raw) return null;

  if (isIssueCode(raw)) {
    const code = /^iss-\d{4}$/i.test(raw) ? raw.toLowerCase() : raw;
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
