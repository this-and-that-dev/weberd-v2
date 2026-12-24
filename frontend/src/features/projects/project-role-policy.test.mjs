import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const frontendRoot = new URL("../../..", import.meta.url);
const checkedRoots = ["src", "prisma/schema.prisma"];
const allowedPolicyFiles = new Set([
  "src/features/projects/project-role-policy.test.mjs",
  "src/features/projects/project-presence.test.mjs",
]);

function collectFiles(pathname) {
  const absolutePath = join(frontendRoot.pathname, pathname);
  const stats = statSync(absolutePath);

  if (stats.isFile()) {
    return [absolutePath];
  }

  return readdirSync(absolutePath).flatMap((entry) => collectFiles(join(pathname, entry)));
}

test("project member role policy does not use read-only member roles in app code", () => {
  const violations = checkedRoots
    .flatMap((root) => collectFiles(root))
    .filter((file) => /\.(mjs|ts|tsx|prisma)$/.test(file))
    .filter((file) => !allowedPolicyFiles.has(file.replace(frontendRoot.pathname, "")))
    .flatMap((file) => {
      const source = readFileSync(file, "utf8");
      return source.includes("VIEWER") || source.includes("조회자") ? [file.replace(frontendRoot.pathname, "")] : [];
    });

  assert.deepEqual(violations, []);
});
