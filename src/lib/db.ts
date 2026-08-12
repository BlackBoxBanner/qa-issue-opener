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
    // Crunchy Bridge uses a team CA; verify via CA file if you add it later.
    // Do not put sslmode in DATABASE_URL or this ssl object is ignored by node-pg.
    ssl: {
      rejectUnauthorized: false,
    },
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

function getPrismaClient() {
  const existing = globalForDb.prisma;
  // After `prisma generate` adds models, a warm global client can miss new delegates.
  if (existing?.userPreference) return existing;
  const client = createPrismaClient();
  globalForDb.prisma = client;
  return client;
}

/** Lazily resolves so schema regenerates during `next dev` pick up new models. */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
