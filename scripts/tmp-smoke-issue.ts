import { prisma } from "../src/lib/db";

async function main() {
  const qa = await prisma.user.findFirst({ where: { role: "QA" } });
  const dev = await prisma.user.findFirst({
    where: { role: "DEVELOPER", active: true },
  });
  if (!qa) throw new Error("no qa");
  const issue = await prisma.issue.create({
    data: {
      title: "Editable grid smoke test",
      description: "Created for verifying inline edit",
      reproductionSteps: "Open issues list and edit a cell",
      expectedResult: "Cell saves",
      actualResult: "N/A",
      scope: "OTHER",
      status: "OPEN",
      createdById: qa.id,
      assigneeId: dev?.id ?? null,
      severity: "MINOR",
    },
  });
  console.log(JSON.stringify({ id: issue.id, assigneeId: issue.assigneeId }));
}

main().finally(() => prisma.$disconnect());
