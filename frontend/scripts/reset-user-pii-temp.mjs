import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  encryptUserPii,
  getUserPiiHash,
  normalizeEmail,
  normalizePhoneNumber,
} from "../src/lib/security/user-pii-crypto.mjs";

const TEMP_PHONE_NUMBER = "010-0000-0000";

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

function buildTemporaryEmail(index, loginId) {
  if (index === 0) {
    return "test@test.com";
  }

  const safeLoginId = String(loginId)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `test+${safeLoginId || `user-${index + 1}`}@test.com`;
}

export function buildTemporaryUserPiiAssignments(users, env = process.env) {
  return users.map((user, index) => {
    const email = normalizeEmail(buildTemporaryEmail(index, user.loginId));
    const phoneNumber = normalizePhoneNumber(TEMP_PHONE_NUMBER);

    return {
      id: user.id,
      loginId: user.loginId,
      email,
      phoneNumber,
      emailEncrypted: encryptUserPii(email, env),
      emailHash: getUserPiiHash(email, env),
      phoneNumberEncrypted: encryptUserPii(phoneNumber, env),
      phoneNumberHash: getUserPiiHash(phoneNumber, env),
    };
  });
}

export async function resetUserPiiToTemporaryValues({ prisma = createPrismaClient(), env = process.env } = {}) {
  const users = await prisma.user.findMany({
    orderBy: {
      createdAt: "asc",
    },
    select: {
      id: true,
      loginId: true,
    },
  });
  const assignments = buildTemporaryUserPiiAssignments(users, env);

  for (const assignment of assignments) {
    await prisma.user.update({
      where: {
        id: assignment.id,
      },
      data: {
        emailEncrypted: assignment.emailEncrypted,
        emailHash: assignment.emailHash,
        phoneNumberEncrypted: assignment.phoneNumberEncrypted,
        phoneNumberHash: assignment.phoneNumberHash,
      },
    });
  }

  return assignments.map(({ id, loginId, email, phoneNumber }) => ({
    id,
    loginId,
    email,
    phoneNumber,
  }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  loadLocalEnv();

  const prisma = createPrismaClient();

  try {
    const assignments = await resetUserPiiToTemporaryValues({ prisma });
    console.log(`Reset encrypted user PII for ${assignments.length} users.`);
    console.table(assignments.map(({ loginId, email, phoneNumber }) => ({ loginId, email, phoneNumber })));
  } finally {
    await prisma.$disconnect();
  }
}
