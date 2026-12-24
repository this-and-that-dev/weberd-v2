import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const nextConfigSource = readFileSync(new URL("../../../next.config.ts", import.meta.url), "utf8");

test("feedback attachments fit within the configured Server Action body limit", () => {
  assert.match(nextConfigSource, /serverActions:\s*\{/);
  assert.match(nextConfigSource, /bodySizeLimit:\s*"35mb"/);
});
