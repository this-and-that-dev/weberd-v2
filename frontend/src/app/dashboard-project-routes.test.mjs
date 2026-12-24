import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const rootPageSource = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const projectsPageSource = existsSync(new URL("./projects/page.tsx", import.meta.url))
  ? readFileSync(new URL("./projects/page.tsx", import.meta.url), "utf8")
  : "";
const dashboardPageSource = existsSync(new URL("./dashboard/page.tsx", import.meta.url))
  ? readFileSync(new URL("./dashboard/page.tsx", import.meta.url), "utf8")
  : "";
const dashboardHomeSource = existsSync(new URL("../features/dashboard/dashboard-home.tsx", import.meta.url))
  ? readFileSync(new URL("../features/dashboard/dashboard-home.tsx", import.meta.url), "utf8")
  : "";
const sharedVisitRecorderSource = existsSync(new URL("../features/dashboard/shared-project-visit-recorder.tsx", import.meta.url))
  ? readFileSync(new URL("../features/dashboard/shared-project-visit-recorder.tsx", import.meta.url), "utf8")
  : "";
const sharePageSource = existsSync(new URL("./share/[shareToken]/page.tsx", import.meta.url))
  ? readFileSync(new URL("./share/[shareToken]/page.tsx", import.meta.url), "utf8")
  : "";

test("root page renders login content with projects as the default destination", () => {
  assert.equal(rootPageSource.includes("<LoginPageContent"), true);
  assert.equal(rootPageSource.includes('defaultCallbackUrl="/projects"'), true);
});

test("dashboard route renders the authenticated dashboard home", () => {
  assert.equal(dashboardPageSource.includes('requireUser("/dashboard")'), true);
  assert.equal(dashboardPageSource.includes("<DashboardHome"), true);
  assert.equal(dashboardPageSource.includes("listProjectsForUser"), true);
  assert.equal(dashboardPageSource.includes("listDashboardDesignHealthForUser"), true);
});

test("login defaults to projects when no callback is provided", () => {
  const loginPageSource = readFileSync(new URL("./login/page.tsx", import.meta.url), "utf8");

  assert.equal(loginPageSource.includes("<LoginPageContent"), true);
  assert.equal(loginPageSource.includes('defaultCallbackUrl="/projects"'), true);
});

test("projects route owns the project list dashboard component", () => {
  assert.equal(projectsPageSource.includes('requireUser("/projects")'), true);
  assert.equal(projectsPageSource.includes("<ProjectDashboard"), true);
  assert.equal(projectsPageSource.includes("listProjectsForUser"), true);
});

test("new project actions use the creation sparkles icon", () => {
  const projectDashboardSource = readFileSync(new URL("../features/dashboard/project-dashboard.tsx", import.meta.url), "utf8");

  assert.equal(projectDashboardSource.includes("Sparkles"), true);
  assert.equal(projectDashboardSource.includes("<Plus size={16} aria-hidden />"), false);
  assert.equal(dashboardHomeSource.includes("Sparkles"), true);
  assert.equal(dashboardHomeSource.includes("<Plus size={16} aria-hidden />"), false);
});

test("dashboard home exposes the planned two-column sections", () => {
  assert.equal(dashboardHomeSource.includes("최근 본 프로젝트"), true);
  assert.equal(dashboardHomeSource.includes("내 프로젝트"), true);
  assert.equal(dashboardHomeSource.includes("공유 프로젝트"), true);
  assert.equal(dashboardHomeSource.includes("설계 점검"), true);
  assert.equal(dashboardHomeSource.includes("최근 변경"), true);
  assert.equal(dashboardHomeSource.includes("휴지통"), true);
  assert.equal(dashboardHomeSource.includes("링크로 본 프로젝트"), true);
  assert.equal(dashboardHomeSource.includes("공유 링크 뷰어"), true);
  assert.equal(dashboardHomeSource.includes("점검 필요"), true);
  assert.equal(dashboardHomeSource.includes("PK 누락"), true);
  assert.equal(dashboardHomeSource.includes("설명 누락"), true);
});

test("dashboard design health renders project grouped issue lists", () => {
  assert.equal(dashboardHomeSource.includes("designHealth.projects.map"), true);
  assert.equal(dashboardHomeSource.includes("projectHealth.categories.map"), true);
  assert.equal(dashboardHomeSource.includes("외 {category.hiddenItemCount}개"), true);
  assert.equal(dashboardHomeSource.includes("그 외 점검 유형"), true);
});

test("dashboard menu switches the right content instead of using hash links", () => {
  assert.equal(dashboardHomeSource.includes("activeDashboardMenu"), true);
  assert.equal(dashboardHomeSource.includes("setActiveDashboardMenu"), true);
  assert.equal(dashboardHomeSource.includes("type=\"button\""), true);
  assert.equal(dashboardHomeSource.includes("aria-selected"), true);
  assert.equal(dashboardHomeSource.includes("href={`#${menuId(label)}`"), false);
});

test("dashboard summary cards stay above the two-column menu layout", () => {
  assert.equal(dashboardHomeSource.includes('aria-label="대시보드 요약"'), true);
  assert.equal(dashboardHomeSource.indexOf('aria-label="대시보드 요약"') < dashboardHomeSource.indexOf('aria-label="대시보드 메뉴"'), true);
});

test("dashboard trash menu renders the soft-deleted projects trash section", () => {
  assert.equal(dashboardHomeSource.includes("Trash2"), true);
  assert.equal(dashboardHomeSource.includes('activeDashboardMenu === "휴지통"'), true);
  assert.equal(dashboardHomeSource.includes("<DashboardTrashSection"), true);
  assert.equal(dashboardPageSource.includes("listDeletedProjectsForUser"), true);
});

test("shared project visits are recorded for the dashboard link history", () => {
  assert.equal(sharePageSource.includes("<SharedProjectVisitRecorder"), true);
  assert.equal(sharedVisitRecorderSource.includes("weberd.recentSharedProjects.v1"), true);
  assert.equal(sharedVisitRecorderSource.includes("shareToken"), true);
});
