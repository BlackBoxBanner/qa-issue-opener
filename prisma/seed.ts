import bcrypt from "bcryptjs";
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import type { Role } from "../src/generated/prisma/client";
import { HOME_STORE_TEST_CASES } from "./data/home-store-test-cases";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
  // Local Postgres usually has no TLS; remote (Crunchy/Neon) needs it.
  ...(() => {
    try {
      const host = new URL(process.env.DATABASE_URL!).hostname;
      if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
        return {};
      }
    } catch {
      /* remote */
    }
    return {
      ssl: {
        rejectUnauthorized: false,
      },
    };
  })(),
});
const prisma = new PrismaClient({ adapter });

const isProduction =
  process.env.SEED_ENV === "production" ||
  process.env.NODE_ENV === "production" ||
  process.env.VERCEL_ENV === "production";

type SeedUser = {
  username: string;
  name: string;
  role: Role;
  password: string;
};

async function upsertUser(user: SeedUser) {
  const passwordHash = await bcrypt.hash(user.password, 12);
  const username = user.username.toLowerCase();
  return prisma.user.upsert({
    where: { username },
    update: {
      name: user.name,
      role: user.role,
      passwordHash,
      active: true,
    },
    create: {
      username,
      name: user.name,
      role: user.role,
      passwordHash,
      active: true,
    },
  });
}

async function seedHomeStoreTestCases(actorId: string) {
  let created = 0;
  let skipped = 0;

  for (const row of HOME_STORE_TEST_CASES) {
    const existing = await prisma.testCase.findUnique({
      where: { code: row.code },
      select: { id: true },
    });
    if (existing) {
      skipped += 1;
      continue;
    }

    const structured = /^([A-Za-z0-9]+)-([A-Za-z0-9]+)-(\d+)$/.exec(row.code);

    await prisma.testCase.create({
      data: {
        code: row.code,
        feature: structured ? structured[1] : null,
        page: structured ? structured[2] : null,
        title: row.title,
        suite: row.suite,
        precondition: row.precondition,
        steps: row.steps,
        expectedResult: row.expectedResult,
        actualResult: row.actualResult,
        remarks: row.remarks,
        status: row.status,
        priority: row.priority,
        platform: row.platform,
        sortOrder: row.sortOrder,
        testedAt: row.testedAt ? new Date(row.testedAt) : null,
        createdById: actorId,
        updatedById: actorId,
      },
    });
    created += 1;
  }

  return { created, skipped };
}

/** Keep in sync with src/lib/workspace.ts */
const DEFAULT_WORKSPACE_ID = "ws_default";
const DEFAULT_PROJECT_ID = "prj_default";
const DEFAULT_PROJECT_KEY = "DEFAULT";
const DEFAULT_WORKSPACE_NAME = "QA Issue Opener";
const DEFAULT_PROJECT_NAME = "Default";

async function upsertDefaultWorkspaceAndProject() {
  await prisma.workspace.upsert({
    where: { id: DEFAULT_WORKSPACE_ID },
    update: { name: DEFAULT_WORKSPACE_NAME },
    create: {
      id: DEFAULT_WORKSPACE_ID,
      name: DEFAULT_WORKSPACE_NAME,
    },
  });
  await prisma.project.upsert({
    where: { id: DEFAULT_PROJECT_ID },
    update: {
      workspaceId: DEFAULT_WORKSPACE_ID,
      key: DEFAULT_PROJECT_KEY,
      name: DEFAULT_PROJECT_NAME,
    },
    create: {
      id: DEFAULT_PROJECT_ID,
      workspaceId: DEFAULT_WORKSPACE_ID,
      key: DEFAULT_PROJECT_KEY,
      name: DEFAULT_PROJECT_NAME,
      description: "",
      status: "ACTIVE",
    },
  });
}

async function main() {
  await upsertDefaultWorkspaceAndProject();

  if (isProduction) {
    const username = (process.env.SEED_ADMIN_USERNAME ?? "admin").toLowerCase();
    const name = process.env.SEED_ADMIN_NAME ?? "Admin";
    const password = process.env.SEED_ADMIN_PASSWORD ?? "P@ssw0rd";

    if (password.length < 8) {
      throw new Error(
        "Production admin password must be at least 8 characters.",
      );
    }

    const admin = await upsertUser({
      username,
      name,
      role: "ADMIN",
      password,
    });

    const cases = await seedHomeStoreTestCases(admin.id);

    console.log("Production seed complete (admin + test cases):");
    console.log(`  ${admin.username} / <seeded password>`);
    console.log(
      `  test cases: ${cases.created} created, ${cases.skipped} already present`,
    );
    return;
  }

  const password = process.env.SEED_DEV_PASSWORD ?? "P@ssw0rd";

  const users: SeedUser[] = [
    { username: "admin", name: "Admin", role: "ADMIN", password },
    { username: "qa", name: "QA", role: "QA", password },
    { username: "dev", name: "Developer", role: "DEVELOPER", password },
    { username: "pm", name: "Product Manager", role: "PM", password },
    { username: "mgmt", name: "Management", role: "MANAGEMENT", password },
  ];

  const created = [];
  for (const user of users) {
    created.push(await upsertUser(user));
  }

  const qa = created.find((u) => u.role === "QA") ?? created[0]!;
  const cases = await seedHomeStoreTestCases(qa.id);

  console.log("Development seed complete (accounts + test cases):");
  for (const user of created) {
    console.log(`  ${user.role.padEnd(10)} ${user.username} / ${password}`);
  }
  console.log(
    `  test cases: ${cases.created} created, ${cases.skipped} already present`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
