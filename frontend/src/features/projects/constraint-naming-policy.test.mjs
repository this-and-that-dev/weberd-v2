import test from "node:test";
import assert from "node:assert/strict";
import {
  buildConstraintBulkRenamePlan,
  buildConstraintPolicyRows,
  buildConstraintPolicyPreviewFromFormat,
  constraintPolicyReservedTokens,
  normalizeConstraintPolicyInput,
  parseConstraintPolicyFormat,
} from "./constraint-naming-policy.mjs";

test("builds PK/UK/INDEX policy rows in a stable display order", () => {
  const rows = buildConstraintPolicyRows([
    { type: "INDEX", prefix: "IX", separator: "-" },
    { type: "PRIMARY_KEY", prefix: "PK", separator: "_" },
    { type: "UNIQUE", prefix: "UK", separator: "_" },
  ]);

  assert.deepEqual(
    rows.map((row) => [row.type, row.label, row.format, row.preview]),
    [
      ["PRIMARY_KEY", "PK", "PK_${TABLE}", "PK_USERS"],
      ["UNIQUE", "UK", "UK_${TABLE}", "UK_USERS"],
      ["INDEX", "INDEX", "IX-${TABLE}-${N:02d}", "IX-USERS-01"],
    ],
  );
});

test("uses saved full formats when they exist", () => {
  const rows = buildConstraintPolicyRows([
    { type: "PRIMARY_KEY", prefix: "PK", separator: "_", format: "PK_${TABLE}_AUTO" },
    { type: "UNIQUE", prefix: "UK", separator: "_", format: "${TABLE}_${COLUMNS}_UK" },
  ]);

  assert.deepEqual(
    rows.slice(0, 2).map((row) => [row.format, row.preview]),
    [
      ["PK_${TABLE}_AUTO", "PK_USERS_AUTO"],
      ["${TABLE}_${COLUMNS}_UK", "USERS_EMAIL_UK"],
    ],
  );
});

test("fills missing rules with the project defaults", () => {
  const rows = buildConstraintPolicyRows([]);

  assert.deepEqual(
    rows.map((row) => [row.type, row.prefix, row.separator, row.preview]),
    [
      ["PRIMARY_KEY", "PK", "_", "PK_USERS"],
      ["UNIQUE", "UK", "_", "UK_USERS"],
      ["INDEX", "IX", "_", "IX_USERS_01"],
    ],
  );
});

test("normalizes empty policy input back to safe defaults", () => {
  assert.deepEqual(normalizeConstraintPolicyInput("", ""), {
    prefix: "IX",
    separator: "_",
  });
});

test("adds detailed example descriptions for each policy type", () => {
  const rows = buildConstraintPolicyRows([]);

  assert.deepEqual(
    rows.map((row) => row.exampleDescription),
    [
      "테이블명 USERS 기준으로 PK 이름을 생성합니다.",
      "테이블명 USERS 기준으로 UK 이름을 생성합니다.",
      "테이블명 USERS와 인덱스 순번 01 기준으로 INDEX 이름을 생성합니다.",
    ],
  );
});

test("parses full token formats into prefix and separator values", () => {
  assert.deepEqual(parseConstraintPolicyFormat("PK_${TABLE}", "PRIMARY_KEY"), {
    prefix: "PK",
    separator: "_",
  });
  assert.deepEqual(parseConstraintPolicyFormat("UQ-${TABLE}-${COLUMNS}", "UNIQUE"), {
    prefix: "UQ",
    separator: "-",
  });
  assert.deepEqual(parseConstraintPolicyFormat("IX_${TABLE}_${N:02d}", "INDEX"), {
    prefix: "IX",
    separator: "_",
  });
});

test("exposes reserved tokens for the policy editor", () => {
  assert.deepEqual(
    constraintPolicyReservedTokens.map((token) => [token.value, token.description]),
    [
      ["${TABLE}", "테이블 물리명"],
      ["${COLUMNS}", "선택한 컬럼명 조합"],
      ["${N:02d}", "인덱스 순번, 0 뒤 숫자로 자리수 지정"],
    ],
  );
});

test("builds a bulk rename plan for existing project constraints", () => {
  const plan = buildConstraintBulkRenamePlan(
    [
      {
        id: "table-1",
        name: "USERS",
        constraints: [
          { id: "pk-1", type: "PRIMARY_KEY", columns: [{ name: "ID", sortOrder: 1 }] },
          { id: "uk-1", type: "UNIQUE", columns: [{ name: "EMAIL", sortOrder: 1 }] },
          { id: "idx-1", type: "INDEX", columns: [{ name: "STATUS", sortOrder: 1 }] },
          { id: "idx-2", type: "INDEX", columns: [{ name: "CREATED_AT", sortOrder: 1 }] },
        ],
      },
    ],
    [
      { type: "PRIMARY_KEY", prefix: "PK", separator: "_" },
      { type: "UNIQUE", prefix: "UK", separator: "_" },
      { type: "INDEX", prefix: "IX", separator: "_" },
    ],
  );

  assert.deepEqual(plan.map((item) => [item.constraintId, item.nextName]), [
    ["pk-1", "PK_USERS"],
    ["uk-1", "UK_USERS"],
    ["idx-1", "IX_USERS_01"],
    ["idx-2", "IX_USERS_02"],
  ]);
});

test("bulk rename plan uses custom full formats", () => {
  const plan = buildConstraintBulkRenamePlan(
    [
      {
        id: "table-1",
        name: "USERS",
        constraints: [
          { id: "pk-1", type: "PRIMARY_KEY", columns: [{ name: "ID", sortOrder: 1 }] },
          { id: "uk-1", type: "UNIQUE", columns: [{ name: "EMAIL", sortOrder: 1 }] },
        ],
      },
    ],
    [
      { type: "PRIMARY_KEY", prefix: "PK", separator: "_", format: "PK_${TABLE}_AUTO" },
      { type: "UNIQUE", prefix: "UK", separator: "_", format: "${TABLE}_${COLUMNS}_UK" },
    ],
  );

  assert.deepEqual(plan.map((item) => item.nextName), ["PK_USERS_AUTO", "USERS_EMAIL_UK"]);
});

test("keeps generated constraint names unique inside a table", () => {
  const plan = buildConstraintBulkRenamePlan(
    [
      {
        id: "table-1",
        name: "USERS",
        constraints: [
          { id: "uk-1", type: "UNIQUE", columns: [{ name: "EMAIL", sortOrder: 1 }] },
          { id: "uk-2", type: "UNIQUE", columns: [{ name: "EMAIL", sortOrder: 1 }] },
        ],
      },
    ],
    [{ type: "UNIQUE", prefix: "UK", separator: "_" }],
  );

  assert.deepEqual(plan.map((item) => item.nextName), ["UK_USERS", "UK_USERS_2"]);
});

test("builds a live preview from the full format string", () => {
  assert.equal(buildConstraintPolicyPreviewFromFormat("PK_${TABLE}_AUTO"), "PK_USERS_AUTO");
  assert.equal(buildConstraintPolicyPreviewFromFormat("${TABLE}_${COLUMNS}_UK"), "USERS_EMAIL_UK");
  assert.equal(buildConstraintPolicyPreviewFromFormat("IDX_${TABLE}_${N:02d}_A"), "IDX_USERS_01_A");
});

test("builds a live preview from variable-width index tokens", () => {
  assert.equal(buildConstraintPolicyPreviewFromFormat("IDX_${TABLE}_${N:01d}"), "IDX_USERS_1");
  assert.equal(buildConstraintPolicyPreviewFromFormat("IDX_${TABLE}_${N:03d}"), "IDX_USERS_001");
});
