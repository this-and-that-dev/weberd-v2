import assert from "node:assert/strict";
import test from "node:test";
import { normalizeCallbackUrl } from "./callback-url.ts";

test("leaves missing callback URL empty so callers can use their own fallback", () => {
  assert.equal(normalizeCallbackUrl(), undefined);
  assert.equal(normalizeCallbackUrl(""), undefined);
});

test("keeps safe relative callback URLs", () => {
  assert.equal(normalizeCallbackUrl("/projects/new"), "/projects/new");
});

test("rejects external callback URLs", () => {
  assert.equal(normalizeCallbackUrl("https://example.com"), "/projects");
  assert.equal(normalizeCallbackUrl("//example.com"), "/projects");
});
