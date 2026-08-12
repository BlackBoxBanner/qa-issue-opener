import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForDb = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
};

function createPool() {
  return new Pool({
    connectionString: process.env.DATABASE_URL!,
    // One connection per serverless isolate — avoids connection storms on Vercel.
    max: 1,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  });
}

function createPrismaClient() {
  const pool = globalForDb.pgPool ?? createPool();
  globalForDb.pgPool = pool;
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export const prisma = globalForDb.prisma ?? createPrismaClient();

// Reuse across warm serverless invocations (not only in development).
globalForDb.prisma = prisma;
