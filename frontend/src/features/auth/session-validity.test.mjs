import assert from "node:assert/strict";
import test from "node:test";
import { shouldInvalidateSessionForPasswordChange } from "../../lib/auth/session-validity.ts";

test("keeps a freshly issued session when password change happened in the same second", () => {
  const issuedAtSeconds = 1_000;
  const passwordChangedAt = new Date(1_000_500);

  assert.equal(shouldInvalidateSessionForPasswordChange(passwordChangedAt, issuedAtSeconds), false);
});

test("invalidates a session issued before the latest password change second", () => {
  const issuedAtSeconds = 1_000;
  const passwordChangedAt = new Date(1_002_000);

  assert.equal(shouldInvalidateSessionForPasswordChange(passwordChangedAt, issuedAtSeconds), true);
});
