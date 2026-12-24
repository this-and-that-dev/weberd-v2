import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const listSource = readFileSync(new URL("./feedback-list.tsx", import.meta.url), "utf8");
const detailSource = readFileSync(new URL("./feedback-detail.tsx", import.meta.url), "utf8");
const detailPageSource = readFileSync(new URL("../../app/feedback/[feedbackId]/page.tsx", import.meta.url), "utf8");

test("feedback list detail links carry the current filtered list URL", () => {
  assert.equal(listSource.includes("currentListPath"), true);
  assert.equal(listSource.includes("function buildFeedbackDetailHref("), true);
  assert.equal(listSource.includes('params.set("from", listPath);'), true);
  assert.equal(listSource.includes("href={buildFeedbackDetailHref(item.id, currentListPath)}"), true);
});

test("feedback detail back link uses the filtered list return path when provided", () => {
  assert.equal(detailPageSource.includes("searchParams: Promise<{"), true);
  assert.equal(detailPageSource.includes("from?: string;"), true);
  assert.equal(detailPageSource.includes("listReturnPath={getFeedbackListReturnPath(filters.from)}"), true);
  assert.equal(detailSource.includes("listReturnPath: string;"), true);
  assert.equal(detailSource.includes('href={listReturnPath}'), true);
});
