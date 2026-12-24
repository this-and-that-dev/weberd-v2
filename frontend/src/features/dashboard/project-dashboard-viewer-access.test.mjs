import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./project-dashboard.tsx", import.meta.url), "utf8");

test("renders project dashboard entry without read-only member role branching", () => {
  assert.equal(source.includes('project.role !=='), false);
  assert.equal(source.includes("프로젝트 목록"), true);
});

test("keeps project edit entry owner-only", () => {
  assert.equal(source.includes('project.role === "OWNER" ? ('), true);
});

test("keeps project row actions as direct links instead of nested button content", () => {
  assert.equal(source.includes('href={`/projects/${project.id}/edit`}'), true);
  assert.equal(source.includes('role="option"\n                  tabIndex={project.id === selectedProject?.id ? 0 : -1}\n                  type="button"'), false);
});

test("keeps project row action buttons the same width without wrapping labels", () => {
  assert.equal(source.includes("h-8 w-full"), true);
  assert.equal(source.includes("sm:w-28"), true);
  assert.equal(source.includes("whitespace-nowrap"), true);
  assert.equal(source.includes("프로젝트수정"), true);
  assert.equal(source.includes("프로젝트열기"), true);
});

test("stacks project list rows and actions on narrow screens", () => {
  assert.equal(source.includes("grid-cols-1"), true);
  assert.equal(source.includes("sm:grid-cols-[minmax(0,1fr)_auto]"), true);
  assert.equal(source.includes("w-full flex-row flex-wrap items-stretch"), true);
  assert.equal(source.includes("sm:w-auto sm:flex-col sm:items-end"), true);
});
