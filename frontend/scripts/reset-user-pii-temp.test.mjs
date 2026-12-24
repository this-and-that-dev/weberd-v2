import assert from "node:assert/strict";
import test from "node:test";

import { buildTemporaryUserPiiAssignments } from "./reset-user-pii-temp.mjs";

const env = {
  USER_PII_ENCRYPTION_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=",
  USER_PII_HASH_KEY: "test-hmac-key",
};

test("builds unique temporary emails and shared temporary phone values", () => {
  const assignments = buildTemporaryUserPiiAssignments(
    [
      { id: "1", loginId: "first.user" },
      { id: "2", loginId: "Second_User" },
      { id: "3", loginId: "third+unsafe" },
    ],
    env,
  );

  assert.deepEqual(
    assignments.map((assignment) => assignment.email),
    ["test@test.com", "test+second_user@test.com", "test+third-unsafe@test.com"],
  );
  assert.deepEqual(
    assignments.map((assignment) => assignment.phoneNumber),
    ["010-0000-0000", "010-0000-0000", "010-0000-0000"],
  );
  assert.equal(new Set(assignments.map((assignment) => assignment.emailHash)).size, 3);
  assert.equal(new Set(assignments.map((assignment) => assignment.phoneNumberHash)).size, 1);
  assert.equal(assignments.every((assignment) => assignment.emailEncrypted.startsWith("v1:")), true);
  assert.equal(assignments.every((assignment) => assignment.phoneNumberEncrypted.startsWith("v1:")), true);
});
