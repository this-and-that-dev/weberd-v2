import assert from "node:assert/strict";
import test from "node:test";

import {
  decryptUserPii,
  encryptUserPii,
  getUserPiiHash,
  normalizeEmail,
  normalizePhoneNumber,
} from "./user-pii-crypto.mjs";

const env = {
  USER_PII_ENCRYPTION_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=",
  USER_PII_HASH_KEY: "test-hmac-key",
};

test("normalizes email and phone values", () => {
  assert.equal(normalizeEmail("  USER@Example.COM "), "user@example.com");
  assert.equal(normalizePhoneNumber("010-1234-5678"), "010-1234-5678");
});

test("encrypts and decrypts user PII without exposing plaintext", () => {
  const encrypted = encryptUserPii("user@example.com", env);

  assert.match(encrypted, /^v1:/);
  assert.equal(encrypted.includes("user@example.com"), false);
  assert.equal(decryptUserPii(encrypted, env), "user@example.com");
});

test("produces different ciphertext for the same plaintext", () => {
  const first = encryptUserPii("user@example.com", env);
  const second = encryptUserPii("user@example.com", env);

  assert.notEqual(first, second);
  assert.equal(decryptUserPii(first, env), decryptUserPii(second, env));
});

test("hash is deterministic and key based", () => {
  assert.equal(getUserPiiHash("user@example.com", env), getUserPiiHash("user@example.com", env));
  assert.notEqual(getUserPiiHash("user@example.com", env), getUserPiiHash("other@example.com", env));
});
