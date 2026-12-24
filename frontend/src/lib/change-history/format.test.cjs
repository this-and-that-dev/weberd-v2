/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildChangeRows,
  formatChangeValue,
  getActionTypeLabel,
  getTargetTypeLabel,
} = require("./format.js");

test("변경 이력 대상과 동작 라벨을 한국어로 표시한다", () => {
  assert.equal(getTargetTypeLabel("TABLE"), "테이블");
  assert.equal(getActionTypeLabel("REORDER"), "정렬 변경");
  assert.equal(getActionTypeLabel("MOVE"), "이동");
  assert.equal(getActionTypeLabel("RESIZE"), "크기 조절");
});

test("컬럼 수치 필드 라벨을 업무 용어로 표시한다", () => {
  const rows = buildChangeRows(
    { precision: 10 },
    { precision: 12 },
  );

  assert.deepEqual(rows, [
    { key: "precision", label: "소수점", before: "10", after: "12" },
  ]);
});

test("변경 전후 JSON 필드를 표시 행으로 변환한다", () => {
  const rows = buildChangeRows(
    { name: "orders", notNull: false, description: null },
    { name: "order_items", notNull: true, description: "주문 품목" },
  );

  assert.deepEqual(rows, [
    { key: "name", label: "이름", before: "orders", after: "order_items" },
    { key: "notNull", label: "NOT NULL", before: "아니오", after: "예" },
    { key: "description", label: "설명", before: "없음", after: "주문 품목" },
  ]);
});

test("수정 이력은 실제 변경된 필드만 표시한다", () => {
  const rows = buildChangeRows(
    { name: "orders", type: "varchar", length: 100, scale: null, notNull: false },
    { name: "orders", type: "text", length: 100, scale: null, notNull: false },
  );

  assert.deepEqual(rows, [
    { key: "type", label: "타입", before: "varchar", after: "text" },
  ]);
});

test("배열과 빈 값을 읽기 쉬운 문자열로 표시한다", () => {
  assert.equal(formatChangeValue(["id", "email"]), "id, email");
  assert.equal(formatChangeValue([]), "없음");
  assert.equal(formatChangeValue(""), "없음");
});

test("객체 배열 변경값은 object Object 대신 필드값으로 표시한다", () => {
  const rows = buildChangeRows(
    {
      columns: [
        {
          name: "email",
          notNull: false,
          defaultValue: null,
          description: "사용자 이메일",
        },
      ],
    },
    {
      columns: 1,
      notNull: true,
    },
  );

  assert.deepEqual(rows, [
    {
      key: "columns",
      label: "컬럼",
      before: "email (NOT NULL: 아니오; 기본값: 없음; 설명: 사용자 이메일)",
      after: "1",
    },
    { key: "notNull", label: "NOT NULL", before: "없음", after: "예" },
  ]);
});

test("DBMS 추가 속성 객체 배열을 읽기 쉬운 문자열로 표시한다", () => {
  assert.equal(
    formatChangeValue([
      {
        kind: "MATERIALIZED",
        expression: "lower(email)",
        sortOrder: 1,
      },
    ]),
    "MATERIALIZED (표현식: lower(email); 순서: 1)",
  );
});

test("이미 object Object로 저장된 문자열은 그대로 노출하지 않는다", () => {
  assert.equal(formatChangeValue("[object Object]"), "객체 값");
  assert.equal(formatChangeValue("변경 전 [object Object]"), "변경 전 객체 값");
});
