import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  encryptUserPii,
  getUserPiiHash,
  normalizeEmail,
  normalizePhoneNumber,
} from "../src/lib/security/user-pii-crypto.mjs";

function loadLocalEnv() {
  const envPath = join(process.cwd(), ".env");

  if (!existsSync(envPath)) {
    return;
  }

  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);

    if (!match || line.trimStart().startsWith("#")) {
      continue;
    }

    const [, key, rawValue] = match;
    process.env[key] ??= rawValue.replace(/^(['"])(.*)\1$/, "$2");
  }
}

export function buildUserPiiBackfillValues(user, env) {
  const email = normalizeEmail(user.email);
  const phoneNumber = normalizePhoneNumber(user.phoneNumber);

  return {
    emailEncrypted: encryptUserPii(email, env),
    emailHash: getUserPiiHash(email, env),
    phoneNumberEncrypted: encryptUserPii(phoneNumber, env),
    phoneNumberHash: getUserPiiHash(phoneNumber, env),
  };
}

export async function backfillUserPii({ prisma = new PrismaClient(), env = process.env } = {}) {
  const users = await prisma.$queryRaw`
    SELECT id, email, "phoneNumber"
    FROM "User"
    WHERE "emailEncrypted" IS NULL
       OR "emailHash" IS NULL
       OR "phoneNumberEncrypted" IS NULL
       OR "phoneNumberHash" IS NULL
  `;

  for (const user of users) {
    const values = buildUserPiiBackfillValues(user, env);

    await prisma.$executeRaw`
      UPDATE "User"
      SET "emailEncrypted" = ${values.emailEncrypted},
          "emailHash" = ${values.emailHash},
          "phoneNumberEncrypted" = ${values.phoneNumberEncrypted},
          "phoneNumberHash" = ${values.phoneNumberHash},
          "updatedAt" = NOW()
      WHERE id = ${user.id}
    `;
  }

  return users.length;
}

export async function finalizeUserPiiMigration({ prisma = new PrismaClient() } = {}) {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "User" ALTER COLUMN "phoneNumberEncrypted" DROP NOT NULL;
    ALTER TABLE "User" ALTER COLUMN "phoneNumberHash" DROP NOT NULL;
    ALTER TABLE "User" ALTER COLUMN "emailEncrypted" SET NOT NULL;
    ALTER TABLE "User" ALTER COLUMN "emailHash" SET NOT NULL;
    ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_email_key";
    ALTER TABLE "User" DROP COLUMN IF EXISTS "phoneNumber";
    ALTER TABLE "User" DROP COLUMN IF EXISTS "email";
  `);
}

function createPrismaClient() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL 환경변수가 설정되지 않았습니다.");
  }

  const connectionUrl = new URL(databaseUrl);
  const sslMode = connectionUrl.searchParams.get("sslmode");
  connectionUrl.searchParams.delete("sslmode");

  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: connectionUrl.toString(),
      max: Number(process.env.WEBERD_DB_POOL_MAX ?? 1),
      ssl: sslMode === "require" ? { rejectUnauthorized: false } : undefined,
    }),
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  loadLocalEnv();

  const prisma = createPrismaClient();

  try {
    const count = await backfillUserPii({ prisma });
    await finalizeUserPiiMigration({ prisma });
    console.log(`Backfilled encrypted user PII for ${count} users and removed plaintext columns.`);
  } finally {
    await prisma.$disconnect();
  }
}
