import assert from "node:assert/strict";
import test from "node:test";

import { getLastRecentProjectId, getRecentDashboardWork } from "./dashboard-recent-work.mjs";

const projects = [
  {
    id: "project-a",
    name: "커머스 주문 플랫폼",
    latestChangeSummary: "결제 테이블 컬럼을 수정했습니다.",
    updatedAtTime: 100,
    folders: [
      {
        id: "folder-a",
          name: "주문 도메인",
          updatedAt: "오늘 13:00",
          updatedAtTime: 300,
          updatedById: "user-a",
          diagrams: [
            {
              id: "diagram-a",
              name: "주문 도메인 ERD",
              updatedAt: "오늘 14:20",
              updatedAtTime: 500,
              updatedById: "user-a",
            },
          ],
        },
    ],
  },
  {
    id: "project-b",
    name: "정산 백오피스",
    latestChangeSummary: null,
    updatedAtTime: 600,
    folders: [
      {
        id: "folder-b",
        name: "정산 규칙",
        updatedAt: "어제 18:05",
        updatedAtTime: 600,
        updatedById: "user-a",
        diagrams: [],
      },
    ],
  },
];

test("uses the most recent work from the last visited project", () => {
  const recentWork = getRecentDashboardWork(projects, ["project-a"], "user-a");

  assert.deepEqual(recentWork, {
    projectId: "project-a",
    projectName: "커머스 주문 플랫폼",
    folderId: "folder-a",
    folderName: "주문 도메인",
    diagramName: "주문 도메인 ERD",
    latestChangeSummary: "결제 테이블 컬럼을 수정했습니다.",
    updatedAt: "오늘 14:20",
    updatedAtTime: 500,
    href: "/projects/project-a/folders/folder-a",
  });
});

test("falls back to the newest accessible work when no recent project exists", () => {
  const recentWork = getRecentDashboardWork(projects, [], "user-a");

  assert.equal(recentWork?.projectId, "project-b");
  assert.equal(recentWork?.folderName, "정산 규칙");
  assert.equal(recentWork?.href, "/projects/project-b/folders/folder-b");
});

test("returns null when there are no projects", () => {
  assert.equal(getRecentDashboardWork([], ["project-a"], "user-a"), null);
});

test("uses only the last visited project id for the recent project badge", () => {
  assert.equal(getLastRecentProjectId(["project-b", "project-a", "project-c"]), "project-b");
  assert.equal(getLastRecentProjectId([]), null);
});

test("ignores work updated by another project member", () => {
  const recentWork = getRecentDashboardWork(
    [
      {
        id: "project-a",
        name: "커머스 주문 플랫폼",
        latestChangeSummary: "다른 사람이 테이블을 수정했습니다.",
        updatedAtTime: 100,
        folders: [
          {
            id: "folder-a",
            name: "주문 도메인",
            updatedAt: "오늘 13:00",
            updatedAtTime: 300,
            updatedById: "other-user",
            diagrams: [
              {
                id: "diagram-a",
                name: "주문 도메인 ERD",
                updatedAt: "오늘 14:20",
                updatedAtTime: 500,
                updatedById: "other-user",
              },
            ],
          },
        ],
      },
      {
        id: "project-b",
        name: "정산 백오피스",
        latestChangeSummary: "내가 정산 규칙을 수정했습니다.",
        updatedAtTime: 200,
        folders: [
          {
            id: "folder-b",
            name: "정산 규칙",
            updatedAt: "오늘 12:00",
            updatedAtTime: 400,
            updatedById: "user-a",
            diagrams: [],
          },
        ],
      },
    ],
    ["project-a"],
    "user-a",
  );

  assert.equal(recentWork?.projectId, "project-b");
  assert.equal(recentWork?.folderName, "정산 규칙");
});

test("returns null when the user has no personal work", () => {
  assert.equal(
    getRecentDashboardWork(
      [
        {
          id: "project-a",
          name: "커머스 주문 플랫폼",
          latestChangeSummary: null,
          updatedAtTime: 100,
          folders: [
            {
              id: "folder-a",
              name: "주문 도메인",
              updatedAt: "오늘 13:00",
              updatedAtTime: 300,
              updatedById: "other-user",
              diagrams: [],
            },
          ],
        },
      ],
      ["project-a"],
      "user-a",
    ),
    null,
  );
});
