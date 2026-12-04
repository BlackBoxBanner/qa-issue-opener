import { formatIssueCode } from "@/lib/issue-code";
import type { PrismaClient } from "@/generated/prisma/client";

type Tx = Pick<PrismaClient, "issueCodeCounter">;

/**
 * Atomically bump the single-row counter and return the next seq + code.
 * Must run inside the same transaction as the Issue create.
 */
export async function allocateIssueCode(tx: Tx): Promise<{
  seq: number;
  code: string;
}> {
  // Ensure the singleton row exists (fresh DBs / after wipe recreate).
  await tx.issueCodeCounter.upsert({
    where: { id: 1 },
    create: { id: 1, nextSeq: 0 },
    update: {},
  });

  const updated = await tx.issueCodeCounter.update({
    where: { id: 1 },
    data: { nextSeq: { increment: 1 } },
  });

  const seq = updated.nextSeq;
  return { seq, code: formatIssueCode(seq) };
}
