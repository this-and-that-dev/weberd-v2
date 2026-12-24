import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const schemaSource = readFileSync(new URL("../../../prisma/schema.prisma", import.meta.url), "utf8");
const diagnosticsRouteUrl = new URL("../../app/api/projects/[projectId]/diagnostics/route.ts", import.meta.url);
const saveStatusSource = readFileSync(new URL("./project-save-status.tsx", import.meta.url), "utf8");
const platformSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");

test("project diagnostic log stores operational context without personal payloads", () => {
  const diagnosticModelSource = schemaSource.slice(
    schemaSource.indexOf("model ProjectDiagnosticLog"),
    schemaSource.indexOf("model ProjectMember"),
  );

  assert.equal(diagnosticModelSource.includes("model ProjectDiagnosticLog"), true);
  assert.equal(diagnosticModelSource.includes("category"), true);
  assert.equal(diagnosticModelSource.includes("operation"), true);
  assert.equal(diagnosticModelSource.includes("errorCode"), true);
  assert.equal(diagnosticModelSource.includes("repeatCount"), true);
  assert.equal(diagnosticModelSource.includes("payload"), false);
  assert.equal(diagnosticModelSource.includes("stackTrace"), false);
  assert.equal(diagnosticModelSource.includes("sessionToken"), false);
});

test("project diagnostics route records sanitized project errors", () => {
  assert.equal(existsSync(diagnosticsRouteUrl), true);

  const routeSource = readFileSync(diagnosticsRouteUrl, "utf8");
  const diagnosticsSource = readFileSync(new URL("../../server/projects/diagnostics.ts", import.meta.url), "utf8");

  assert.equal(routeSource.includes("recordProjectDiagnosticLog"), true);
  assert.equal(routeSource.includes("requireUser"), true);
  assert.equal(diagnosticsSource.includes("sanitizeDiagnosticText"), true);
  assert.equal(diagnosticsSource.includes("userAgent"), true);
  assert.equal(diagnosticsSource.includes("repeatCount"), true);
  assert.equal(diagnosticsSource.includes("const repeatWindowMs = 60 * 60_000;"), true);
  assert.equal(diagnosticsSource.includes("[redacted]"), true);
  assert.equal(diagnosticsSource.includes("sessionToken"), false);
});

test("project save status reports final failures to diagnostics endpoint", () => {
  assert.equal(saveStatusSource.includes("reportProjectDiagnosticLog"), true);
  assert.equal(saveStatusSource.includes("getProjectSaveFailureMessage"), true);
  assert.equal(saveStatusSource.includes("저장 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요."), true);
  assert.equal(saveStatusSource.includes("category: \"SAVE\""), true);
  assert.equal(saveStatusSource.includes("operation: options.operation"), true);
  assert.equal(saveStatusSource.includes("getDiagnosticErrorSummary"), true);
  assert.equal(saveStatusSource.includes("getDiagnosticErrorCode"), true);
  assert.equal(saveStatusSource.includes("NEXT_SERVER_ACTION_MASKED"), true);
  assert.equal(saveStatusSource.includes("CLIENT_OFFLINE"), true);
  assert.equal(saveStatusSource.includes("digest"), true);
  assert.equal(saveStatusSource.includes("browserOnline"), true);
  assert.equal(saveStatusSource.includes("stack"), false);
  assert.equal(saveStatusSource.includes("FormData"), false);
});

test("project save status cancels stale saves after leaving project detail", () => {
  assert.equal(saveStatusSource.includes("isStaleProjectSavePath"), true);
  assert.equal(saveStatusSource.includes("reportStaleProjectSaveAction"), true);
  assert.equal(saveStatusSource.includes("STALE_PROJECT_SAVE_ACTION"), true);
  assert.equal(saveStatusSource.includes("프로젝트 상세 화면을 벗어난 뒤 예약된 저장이 실행되어 취소했습니다."), true);
  assert.equal(saveStatusSource.includes("return true;"), true);
});

test("project save diagnostics normalizes digest text before appending it to messages", () => {
  assert.equal(saveStatusSource.includes("normalizeDiagnosticCodePart(errorRecord.digest).slice(0, 32)"), true);
  assert.equal(saveStatusSource.includes("const digest = getDiagnosticDigest(error);"), true);
  assert.equal(saveStatusSource.includes("errorRecord.digest : null"), false);
});

test("project save server actions record safe diagnostic failure codes before throwing masked errors", () => {
  assert.equal(platformSource.includes("recordProjectSaveDiagnosticFailure"), true);
  assert.equal(platformSource.includes("recordProjectSaveActionError"), true);
  assert.equal(platformSource.includes("getServerActionFailureCause"), true);
  assert.equal(platformSource.includes("서버 저장 액션 실패"), true);
  assert.equal(platformSource.includes("원인:"), true);
  assert.equal(platformSource.includes("PRISMA_"), true);
  assert.equal(platformSource.includes("DATABASE_CONNECTION_ERROR"), true);
  assert.equal(platformSource.includes("VALIDATION_ZOD_ERROR"), true);
  assert.equal(platformSource.includes("EDIT_LOCK_EXPIRED"), true);
  assert.equal(platformSource.includes("EDIT_LOCK_ENFORCEMENT"), true);
  assert.equal(platformSource.includes("isProjectEditLockEnforcementEnabled"), true);
  assert.equal(platformSource.includes("TABLE_POSITION_TARGET_NOT_FOUND"), true);
  assert.equal(platformSource.includes('operation: "COLUMN_GRID_SAVE"'), true);
  assert.equal(platformSource.includes('operation: "TABLE_POSITION_SAVE"'), true);
  assert.equal(saveStatusSource.includes("서버 액션 오류가 Next.js 운영 빌드에서 마스킹되었습니다."), true);
  assert.equal(saveStatusSource.includes("NEXT_SERVER_ACTION_MASKED"), true);
  assert.equal(platformSource.includes("stack"), false);
});

test("table management save toasts do not expose masked server component errors", () => {
  const tableManagementSource = readFileSync(
    new URL("../table-management/table-management-panel.tsx", import.meta.url),
    "utf8",
  );
  const shareButtonSource = readFileSync(new URL("./project-share-button.tsx", import.meta.url), "utf8");

  assert.equal(tableManagementSource.includes("getProjectSaveFailureMessage"), true);
  assert.equal(tableManagementSource.includes("showToast(error instanceof Error ? error.message"), false);
  assert.equal(shareButtonSource.includes("getProjectSaveFailureMessage"), true);
  assert.equal(shareButtonSource.includes("showToast(error instanceof Error ? error.message"), false);
});
