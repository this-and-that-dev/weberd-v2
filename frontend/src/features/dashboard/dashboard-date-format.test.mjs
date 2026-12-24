import assert from "node:assert/strict";
import test from "node:test";

import { formatDashboardDateTime } from "./dashboard-date-format.mjs";

const now = new Date("2026-05-16T17:40:00+09:00");

test("formats today's date with time", () => {
  assert.equal(formatDashboardDateTime(new Date("2026-05-16T14:20:00+09:00"), now), "오늘 14:20");
});

test("formats yesterday's date with time", () => {
  assert.equal(formatDashboardDateTime(new Date("2026-05-15T18:05:00+09:00"), now), "어제 18:05");
});

test("formats older dates in the same year without time", () => {
  assert.equal(formatDashboardDateTime(new Date("2026-05-10T09:30:00+09:00"), now), "5월 10일 일 09:30");
});

test("formats dates from another year with the year", () => {
  assert.equal(formatDashboardDateTime(new Date("2025-12-31T23:59:00+09:00"), now), "2025년 12월 31일 수 23:59");
});

test("returns a fallback for invalid dates instead of throwing during render", () => {
  assert.equal(formatDashboardDateTime(new Date(""), now), "-");
});
