import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const platformSource = readFileSync(new URL("./platform.ts", import.meta.url), "utf8");

test("platform actions keep form schemas in a focused module", () => {
  assert.equal(existsSync(new URL("./platform/schemas.ts", import.meta.url)), true);
  assert.equal(platformSource.includes('from "@/server/actions/platform/schemas"'), true);
  assert.equal(platformSource.includes("const projectSchema = z.object"), false);
  assert.equal(platformSource.includes("function readForm(formData: FormData)"), false);
});
