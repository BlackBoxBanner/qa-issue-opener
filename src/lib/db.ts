import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/** Bump when Prisma schema fields/models change so warm `next dev` clients reload. */
const PRISMA_CLIENT_REV = 43;

const globalForDb = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaRev: number | undefined;
  pgPool: Pool | undefined;
};

function shouldUseSsl(connectionString: string): boolean {
  try {
    const url = new URL(connectionString);
    const host = url.hostname;
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return false;
    }
    const sslmode = url.searchParams.get("sslmode");
    if (sslmode === "disable") return false;
    if (
      sslmode === "require" ||
      sslmode === "verify-full" ||
      sslmode === "verify-ca"
    ) {
      return true;
    }
  } catch {
    // Fall through — treat unknown URLs as remote (SSL on).
  }
  // Remote hosts (Crunchy/Neon/Vercel): enable TLS; team CA verify can be added later.
  return true;
}

function createPool() {
  const connectionString = process.env.DATABASE_URL!;
  const defaultMax = process.env.VERCEL ? 2 : 10;
  const parsedMax = Number(process.env.PG_POOL_MAX);
  const max =
    Number.isFinite(parsedMax) && parsedMax > 0
      ? Math.floor(parsedMax)
      : defaultMax;
  return new Pool({
    connectionString,
    // Do not put sslmode in DATABASE_URL or this ssl object is ignored by node-pg.
    ...(shouldUseSsl(connectionString)
      ? { ssl: { rejectUnauthorized: false } }
      : {}),
    max,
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
  // After `prisma generate`, a warm global client can miss new fields/models.
  if (existing && globalForDb.prismaRev === PRISMA_CLIENT_REV) {
    return existing;
  }
  const client = createPrismaClient();
  globalForDb.prisma = client;
  globalForDb.prismaRev = PRISMA_CLIENT_REV;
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
