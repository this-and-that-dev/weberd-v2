/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");

const { isProjectChangeHistorySchemaMissing } = require("./errors.js");

test("ProjectChangeLog 테이블 미적용 오류를 식별한다", () => {
  assert.equal(
    isProjectChangeHistorySchemaMissing({
      code: "P2021",
      message: "The table `public.ProjectChangeLog` does not exist in the current database.",
    }),
    true,
  );
});

test("다른 Prisma 오류는 변경 이력 스키마 미적용으로 처리하지 않는다", () => {
  assert.equal(
    isProjectChangeHistorySchemaMissing({
      code: "P2025",
      message: "Record not found.",
    }),
    false,
  );
});
