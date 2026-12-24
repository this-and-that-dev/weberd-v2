import assert from "node:assert/strict";
import test from "node:test";

import { buildUserPiiBackfillValues, finalizeUserPiiMigration } from "./backfill-user-pii.mjs";

const env = {
  USER_PII_ENCRYPTION_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=",
  USER_PII_HASH_KEY: "test-hmac-key",
};

test("builds encrypted and hashed values for an existing plaintext user", () => {
  const result = buildUserPiiBackfillValues(
    {
      email: " USER@Example.COM ",
      phoneNumber: "010-1234-5678",
    },
    env,
  );

  assert.equal(result.emailHash.length, 64);
  assert.equal(result.phoneNumberHash.length, 64);
  assert.match(result.emailEncrypted, /^v1:/);
  assert.match(result.phoneNumberEncrypted, /^v1:/);
  assert.equal(result.emailEncrypted.includes("USER@Example.COM"), false);
  assert.equal(result.phoneNumberEncrypted.includes("010-1234-5678"), false);
});

test("finalizes migration by removing plaintext columns", async () => {
  const executedSql = [];
  const prisma = {
    async $executeRawUnsafe(sql) {
      executedSql.push(sql);
    },
  };

  await finalizeUserPiiMigration({ prisma });

  assert.equal(executedSql.length, 1);
  assert.match(executedSql[0], /ALTER COLUMN "emailEncrypted" SET NOT NULL/);
  assert.match(executedSql[0], /ALTER COLUMN "phoneNumberEncrypted" DROP NOT NULL/);
  assert.match(executedSql[0], /ALTER COLUMN "phoneNumberHash" DROP NOT NULL/);
  assert.doesNotMatch(executedSql[0], /ALTER COLUMN "phoneNumberEncrypted" SET NOT NULL/);
  assert.doesNotMatch(executedSql[0], /ALTER COLUMN "phoneNumberHash" SET NOT NULL/);
  assert.match(executedSql[0], /DROP COLUMN IF EXISTS "phoneNumber"/);
  assert.match(executedSql[0], /DROP COLUMN IF EXISTS "email"/);
});
