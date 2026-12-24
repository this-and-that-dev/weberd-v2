import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const samplePageSource = readFileSync(new URL("../../app/sample/table-management/page.tsx", import.meta.url), "utf8");

test("table management sample page delegates fixture loading to a sample data module", () => {
  assert.equal(existsSync(new URL("./table-management-sample-data.ts", import.meta.url)), true);
  assert.equal(samplePageSource.includes("@/features/table-management/table-management-sample-data"), true);
  assert.equal(samplePageSource.includes("@/lib/db/prisma"), false);
  assert.equal(samplePageSource.includes("function getColumnKey"), false);
  assert.equal(samplePageSource.includes("const sampleFolderInclude"), false);
});
