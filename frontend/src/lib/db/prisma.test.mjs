import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("imports the Prisma module without DATABASE_URL during build-time route collection", async () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;

  try {
    const prismaModule = await import(`./prisma.ts?no-database-url=${Date.now()}`);

    assert.equal(typeof prismaModule.prisma, "object");
  } finally {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  }
});

test("reuses the Prisma client in production so each property access does not create a new pg pool", async () => {
  const source = await readFile(new URL("./prisma.ts", import.meta.url), "utf8");

  assert.doesNotMatch(
    source,
    /if \(process\.env\.NODE_ENV !== "production"\) \{\s*globalForPrisma\.prisma = prismaClient;\s*\}/,
  );
  assert.match(source, /globalForPrisma\.prisma = prismaClient;/);
});
