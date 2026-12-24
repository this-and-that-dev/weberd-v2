import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function createPrismaClient() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL 환경변수가 설정되지 않았습니다.");
  }

  const connectionUrl = new URL(databaseUrl);
  const sslMode = connectionUrl.searchParams.get("sslmode");
  connectionUrl.searchParams.delete("sslmode");
  const parsedPoolMax = Number(process.env.WEBERD_DB_POOL_MAX ?? 1);
  const databasePoolMax = Number.isFinite(parsedPoolMax) && parsedPoolMax > 0
    ? Math.min(parsedPoolMax, 5)
    : 1;

  const adapter = new PrismaPg({
    connectionString: connectionUrl.toString(),
    max: databasePoolMax,
    ssl: sslMode === "require" ? { rejectUnauthorized: false } : undefined,
  });

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

function getPrismaClient() {
  const prismaClient = globalForPrisma.prisma ?? createPrismaClient();

  globalForPrisma.prisma = prismaClient;

  return prismaClient;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const prismaClient = getPrismaClient();
    const value = Reflect.get(prismaClient, property, prismaClient);

    return typeof value === "function" ? value.bind(prismaClient) : value;
  },
});
