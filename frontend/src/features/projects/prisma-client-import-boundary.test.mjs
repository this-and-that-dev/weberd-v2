import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import test from "node:test";

const projectRoot = resolve(import.meta.dirname, "../../..");
const clientComponentFiles = [
  "src/features/projects/dbms-select-field.tsx",
  "src/features/projects/new-project-form.tsx",
  "src/features/projects/project-share-button.tsx",
];

test("client project components import Prisma only as types", async () => {
  const runtimeImports = [];

  for (const filePath of clientComponentFiles) {
    const absolutePath = resolve(projectRoot, filePath);
    const source = await readFile(absolutePath, "utf8");

    if (!source.startsWith('"use client";')) {
      continue;
    }

    const matches = source.matchAll(/^\s*import\s+(?!type\b)[^;]*from\s+["']@prisma\/client["'];/gm);
    for (const match of matches) {
      runtimeImports.push(`${relative(projectRoot, absolutePath)}: ${match[0].trim()}`);
    }
  }

  assert.deepEqual(runtimeImports, []);
});
