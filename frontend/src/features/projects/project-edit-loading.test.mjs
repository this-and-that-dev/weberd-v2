import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const loadingUrl = new URL("../../app/projects/[projectId]/edit/loading.tsx", import.meta.url);

test("project edit route owns its loading skeleton instead of inheriting the canvas detail skeleton", () => {
  assert.equal(existsSync(loadingUrl), true);

  const source = readFileSync(loadingUrl, "utf8");

  assert.equal(source.includes("ProjectEditLoading"), true);
  assert.equal(source.includes("프로젝트 수정"), true);
  assert.equal(source.includes("CanvasSkeleton"), false);
  assert.equal(source.includes("업무 폴더 패널"), false);
});

test("project edit loading explanations follow the one-column responsive layout", () => {
  const source = readFileSync(loadingUrl, "utf8");

  assert.equal(source.includes("lg:hidden"), true);
  assert.equal(source.includes("hidden space-y-3 rounded-md border border-border-subtle p-4 lg:block"), true);
});

test("project edit loading inline explanations are not styled like cards", () => {
  const source = readFileSync(loadingUrl, "utf8");

  assert.equal(source.includes("rounded-md border border-border-subtle bg-surface-muted p-3 ${className}"), false);
  assert.equal(source.includes("border-l border-border-subtle pl-3 ${className}"), false);
  assert.equal(source.includes("rounded-md bg-surface-muted/60 px-2.5 py-2 ${className}"), true);
});

test("project edit loading avoids a nested input card on one-column layouts", () => {
  const source = readFileSync(loadingUrl, "utf8");

  assert.equal(source.includes("space-y-5 rounded-md border border-border-subtle p-4"), false);
  assert.equal(source.includes("space-y-5 lg:rounded-md lg:border lg:border-border-subtle lg:p-4"), true);
});
