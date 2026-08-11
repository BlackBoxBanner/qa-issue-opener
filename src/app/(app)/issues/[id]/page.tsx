import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import {
  adminStatusOptions,
  canEditIssue,
  canReopenIssue,
  canUpdateStatus,
  developerStatusOptions,
} from "@/lib/permissions";
import { DetailLoading } from "@/components/page-loading";
import { IssueDetailClient } from "./issue-detail-client";

export default function IssuePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <IssueContent params={params} />
    </Suspense>
  );
}

async function IssueContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;

  const [issue, developers] = await Promise.all([
    prisma.issue.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, username: true, role: true } },
        assignee: { select: { id: true, name: true, username: true, role: true } },
        statusHistory: {
          include: { changedBy: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        },
        messages: {
          include: { author: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    prisma.user.findMany({
      where: { role: "DEVELOPER", active: true },
      select: { id: true, name: true, username: true },
      orderBy: { name: "asc" },
    }),
  ]);

  if (!issue) notFound();

  const serialized = JSON.parse(JSON.stringify(issue));

  return (
    <IssueDetailClient
      issue={serialized}
      user={{ id: user.id, role: user.role }}
      developers={developers}
      canEdit={canEditIssue(user.role, issue.status, issue.createdById, user.id)}
      canReopen={canReopenIssue(user.role, issue.status, issue.createdById, user.id)}
      canUpdateStatus={canUpdateStatus(user.role)}
      statusOptions={
        user.role === "ADMIN"
          ? adminStatusOptions(issue.status)
          : developerStatusOptions(issue.status)
      }
    />
  );
}
