import bcrypt from "bcryptjs";
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import type { Role } from "../src/generated/prisma/client";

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

async function main() {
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

    console.log("Production seed complete (admin only):");
    console.log(`  ${admin.username} / <seeded password>`);
    return;
  }

  const password = process.env.SEED_DEV_PASSWORD ?? "P@ssw0rd";

  const users: SeedUser[] = [
    { username: "admin", name: "Admin", role: "ADMIN", password },
    { username: "qa", name: "QA", role: "QA", password },
    { username: "dev", name: "Developer", role: "DEVELOPER", password },
    { username: "pm", name: "Product Manager", role: "PM", password },
  ];

  const created = [];
  for (const user of users) {
    created.push(await upsertUser(user));
  }

  console.log("Development seed complete (accounts only, no issues):");
  for (const user of created) {
    console.log(`  ${user.role.padEnd(10)} ${user.username} / ${password}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
