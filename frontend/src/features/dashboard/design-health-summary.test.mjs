import assert from "node:assert/strict";
import test from "node:test";

import { buildDashboardDesignHealth } from "./design-health-summary.mjs";

const projects = [
  {
    id: "project-a",
    name: "커머스 주문 플랫폼",
    folders: [
      {
        id: "folder-a",
        name: "주문",
        diagrams: [
          {
            id: "diagram-a",
            tables: [
              {
                id: "orders",
                name: "orders",
                displayName: "주문",
                description: "주문 기본 테이블",
                columns: [
                  { id: "order-id", name: "id", displayName: "ID", description: "주문 ID", isPrimaryKey: true },
                  { id: "order-status", name: "status", displayName: null, description: "", isPrimaryKey: false },
                ],
                foreignKeys: [],
                references: [{ id: "rel-a" }],
              },
              {
                id: "payment-logs",
                name: "payment_logs",
                displayName: null,
                description: "",
                columns: [
                  { id: "payment-log-id", name: "id", displayName: null, description: null, isPrimaryKey: false },
                ],
                foreignKeys: [],
                references: [],
              },
              {
                id: "empty-temp",
                name: "empty_temp",
                displayName: null,
                description: null,
                columns: [],
                foreignKeys: [],
                references: [],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "project-b",
    name: "정산 백오피스",
    folders: [
      {
        id: "folder-b",
        name: "정산",
        diagrams: [
          {
            id: "diagram-b",
            tables: [
              {
                id: "settlements",
                name: "settlements",
                displayName: "정산",
                description: "정산 테이블",
                columns: [
                  { id: "settlement-id", name: "id", displayName: "ID", description: "정산 ID", isPrimaryKey: true },
                ],
                foreignKeys: [{ id: "rel-b" }],
                references: [],
              },
            ],
          },
        ],
      },
    ],
  },
];

test("builds project grouped design health issues with counts and sample items", () => {
  const health = buildDashboardDesignHealth(projects);

  assert.equal(health.totalIssueCount, 9);
  assert.equal(health.summary.missingPrimaryKeyTables, 2);
  assert.equal(health.summary.emptyTables, 1);
  assert.equal(health.summary.isolatedTables, 2);
  assert.equal(health.summary.missingDescriptions, 4);
  assert.equal(health.projects.length, 1);
  assert.equal(health.projects[0].projectName, "커머스 주문 플랫폼");
  assert.equal(health.projects[0].issueCount, 9);
  assert.deepEqual(
    health.projects[0].categories.map((category) => category.label),
    ["PK 없는 테이블", "컬럼 없는 테이블", "관계 없는 테이블"],
  );
  assert.deepEqual(health.projects[0].categories[0].items, ["payment_logs", "empty_temp"]);
});

test("limits visible categories and items while preserving remaining counts", () => {
  const health = buildDashboardDesignHealth([
    {
      id: "project-a",
      name: "대형 프로젝트",
      folders: [
        {
          id: "folder-a",
          name: "업무",
          diagrams: [
            {
              id: "diagram-a",
              tables: Array.from({ length: 5 }, (_, index) => ({
                id: `table-${index}`,
                name: `table_${index}`,
                displayName: null,
                description: null,
                columns: [],
                foreignKeys: [],
                references: [],
              })),
            },
          ],
        },
      ],
    },
  ]);

  assert.equal(health.projects[0].hiddenCategoryCount, 1);
  assert.equal(health.projects[0].categories[0].items.length, 3);
  assert.equal(health.projects[0].categories[0].hiddenItemCount, 2);
});

test("returns empty health when projects have no design issues", () => {
  const health = buildDashboardDesignHealth([
    {
      id: "project-ok",
      name: "정상 프로젝트",
      folders: [
        {
          id: "folder-ok",
          name: "업무",
          diagrams: [
            {
              id: "diagram-ok",
              tables: [
                {
                  id: "users",
                  name: "users",
                  displayName: "사용자",
                  description: "사용자 기본 정보",
                  columns: [
                    { id: "user-id", name: "id", displayName: "ID", description: "사용자 ID", isPrimaryKey: true },
                  ],
                  foreignKeys: [],
                  references: [{ id: "rel-ok" }],
                },
              ],
            },
          ],
        },
      ],
    },
  ]);

  assert.equal(health.totalIssueCount, 0);
  assert.deepEqual(health.projects, []);
});
