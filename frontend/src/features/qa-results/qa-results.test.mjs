import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  calculateQaArtifactExpiresAt,
  hasSufficientIssueEvidence,
  isSafePrivateArtifactPath,
  maskQaMetadata,
  maskQaSensitiveText,
  QA_ARTIFACT_RETENTION_DAYS,
  resolveQaRunSource,
  runExpiredQaArtifactCleanup,
  sortQaIssues,
  validateQaArtifactInput,
  validateQaRunPayload,
} from "./qa-results-policy.mjs";

const frontendRoot = process.cwd();

test("QA 내부 저장 입력 검증은 필수값 누락과 테스트 수 정합성 오류를 거부한다", () => {
  const missingTarget = validateQaRunPayload({
    failedCount: 0,
    finalDecision: "PASS",
    passedCount: 1,
    scopeDocumentPath: "docs/planning/features/qa-results.md",
    skippedCount: 0,
    source: "CODEX_COMMAND",
    totalCount: 1,
  });
  assert.equal(missingTarget.ok, false);

  const countMismatch = validateQaRunPayload({
    failedCount: 1,
    finalDecision: "FAIL",
    passedCount: 4,
    scopeDocumentPath: "docs/planning/features/qa-results.md",
    skippedCount: 0,
    source: "QA_CLI",
    target: "ERD 편집기",
    totalCount: 6,
  });
  assert.equal(countMismatch.ok, false);
});

test("QA 내부 저장 입력 검증은 failedCount와 issueCount가 다른 경우를 허용하고 issueCount를 이슈 개수로 계산한다", () => {
  const result = validateQaRunPayload({
    failedCount: 1,
    finalDecision: "FAIL",
    issues: [
      { severity: "HIGH", title: "테이블 저장 실패" },
      { severity: "LOW", title: "토스트 문구 잘림" },
    ],
    passedCount: 9,
    scopeDocumentCommitHash: "abc1234",
    scopeDocumentContentHash: "sha256-content",
    scopeDocumentPath: "docs/planning/features/erd-editor.md",
    skippedCount: 0,
    source: "QA_CLI",
    target: "ERD 편집기 저장 흐름",
    totalCount: 10,
  });

  assert.equal(result.ok, true);
  assert.equal(result.value.failedCount, 1);
  assert.equal(result.value.issueCount, 2);
  assert.equal(result.value.scopeDocumentCommitHash, "abc1234");
  assert.equal(result.value.scopeDocumentContentHash, "sha256-content");

  const issueCountMismatch = validateQaRunPayload({
    failedCount: 1,
    finalDecision: "FAIL",
    issueCount: 1,
    issues: [
      { severity: "HIGH", title: "오류 1" },
      { severity: "LOW", title: "오류 2" },
    ],
    passedCount: 9,
    scopeDocumentPath: "docs/planning/features/erd-editor.md",
    skippedCount: 0,
    source: "QA_CLI",
    target: "ERD 편집기 저장 흐름",
    totalCount: 10,
  });
  assert.equal(issueCountMismatch.ok, false);
});

test("기준 문서가 없는 QA 실행은 COMPLETED 상태와 NEEDS_SCOPE_DOCUMENT 판단으로 저장된다", () => {
  const result = validateQaRunPayload({
    failedCount: 0,
    passedCount: 5,
    skippedCount: 0,
    source: "CODEX_COMMAND",
    target: "미지정 기능 점검",
    totalCount: 5,
  });

  assert.equal(result.ok, true);
  assert.equal(result.value.status, "COMPLETED");
  assert.equal(result.value.finalDecision, "NEEDS_SCOPE_DOCUMENT");
  assert.equal(result.value.scopeDocumentPath, null);

  const forcedPassWithoutDoc = validateQaRunPayload({
    failedCount: 0,
    finalDecision: "PASS",
    passedCount: 5,
    skippedCount: 0,
    source: "CODEX_COMMAND",
    target: "미지정 기능 점검",
    totalCount: 5,
  });
  assert.equal(forcedPassWithoutDoc.ok, false);
});

test("호출 채널과 payload source가 불일치하면 거부한다", () => {
  const mismatch = resolveQaRunSource({
    channelSource: "CODEX_COMMAND",
    requestedSource: "QA_CLI",
  });
  assert.equal(mismatch.ok, false);

  const matched = resolveQaRunSource({
    channelSource: "QA_CLI",
    requestedSource: undefined,
  });
  assert.equal(matched.ok, true);
  assert.equal(matched.source, "QA_CLI");
});

test("증거 자료 검증은 허용 유형, 비공개 경로, 파일 크기, MIME, 전체 캡처 사유, 30일 만료를 검증한다", () => {
  const now = new Date("2026-06-08T00:00:00.000Z");

  assert.equal(isSafePrivateArtifactPath("run-1/shot.png"), true);
  assert.equal(isSafePrivateArtifactPath("https://cdn.example.com/shot.png"), false);
  assert.equal(isSafePrivateArtifactPath("/public/shot.png"), false);
  assert.equal(isSafePrivateArtifactPath("../secret.txt"), false);

  const validShot = validateQaArtifactInput(
    {
      captureScope: "PARTIAL",
      filePath: "run-1/error-modal.png",
      fileSizeBytes: 24_500,
      mimeType: "image/png",
      title: "오류 모달 캡처",
      type: "SCREENSHOT",
    },
    now,
  );
  assert.equal(validShot.ok, true);
  assert.equal(
    validShot.value.expiresAt.getTime(),
    calculateQaArtifactExpiresAt(now, QA_ARTIFACT_RETENTION_DAYS).getTime(),
  );

  const invalidType = validateQaArtifactInput(
    {
      filePath: "run-1/video.mp4",
      fileSizeBytes: 1024,
      mimeType: "video/mp4",
      title: "녹화 영상",
      type: "VIDEO",
    },
    now,
  );
  assert.equal(invalidType.ok, false);

  const invalidMime = validateQaArtifactInput(
    {
      filePath: "run-1/script.sh",
      fileSizeBytes: 1024,
      mimeType: "application/x-sh",
      title: "스크립트",
      type: "CONSOLE_LOG",
    },
    now,
  );
  assert.equal(invalidMime.ok, false);

  const oversized = validateQaArtifactInput(
    {
      filePath: "run-1/huge.png",
      fileSizeBytes: 20 * 1024 * 1024,
      mimeType: "image/png",
      title: "초대형 이미지",
      type: "SCREENSHOT",
    },
    now,
  );
  assert.equal(oversized.ok, false);

  const fullWithoutReason = validateQaArtifactInput(
    {
      captureScope: "FULL",
      filePath: "run-1/full.png",
      fileSizeBytes: 10_000,
      mimeType: "image/png",
      title: "전체 화면 캡처",
      type: "SCREENSHOT",
    },
    now,
  );
  assert.equal(fullWithoutReason.ok, false);

  const fullWithReason = validateQaArtifactInput(
    {
      captureScope: "FULL",
      filePath: "run-1/full.png",
      fileSizeBytes: 10_000,
      metadata: { fullCaptureReason: "전역 헤더와 캔버스 겹침 맥락 확인 필요" },
      mimeType: "image/png",
      title: "전체 화면 캡처",
      type: "SCREENSHOT",
    },
    now,
  );
  assert.equal(fullWithReason.ok, true);
});

test("민감 정보 마스킹은 토큰, 쿠키, 비밀번호, 이메일, 휴대폰번호를 가린다", () => {
  const raw =
    "Authorization: Bearer abc.def.ghi; Cookie: session=xyz; password=mySecret123; user=tester@example.com; phone=010-1234-5678";
  const masked = maskQaSensitiveText(raw);

  assert.doesNotMatch(masked, /abc\.def\.ghi/);
  assert.doesNotMatch(masked, /session=xyz/);
  assert.doesNotMatch(masked, /mySecret123/);
  assert.doesNotMatch(masked, /tester@example\.com/);
  assert.doesNotMatch(masked, /010-1234-5678/);

  const maskedMeta = maskQaMetadata({ authorization: "Bearer secret", note: "mail tester@example.com" });
  assert.equal(maskedMeta.authorization, "[MASKED]");
  assert.equal(maskedMeta.note, "mail [MASKED_EMAIL]");
});

test("만료된 증거 자료 정리 작업은 파일 삭제 성공 시에만 deletedAt과 deleteReason을 갱신한다", async () => {
  const deletedFiles = [];
  const markedRows = [];

  const result = await runExpiredQaArtifactCleanup({
    deleteFile: async (filePath) => {
      if (filePath.includes("locked")) {
        throw new Error("EACCES");
      }
      deletedFiles.push(filePath);
    },
    findExpiredArtifacts: async () => [
      { filePath: "run-1/old.png", id: "art-1" },
      { filePath: "run-1/locked.zip", id: "art-2" },
    ],
    markArtifactDeleted: async (id, data) => {
      markedRows.push({ data, id });
    },
    now: new Date("2026-07-10T00:00:00.000Z"),
  });

  assert.deepEqual(deletedFiles, ["run-1/old.png"]);
  assert.equal(result.deletedCount, 1);
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].id, "art-2");
  assert.equal(markedRows.length, 1);
  assert.equal(markedRows[0].id, "art-1");
  assert.equal(markedRows[0].data.deleteReason, "보관 기간 만료(30일)");
});

test("오류 목록 정렬은 심각도 우선, 동일 심각도는 테스트 식별자 순으로 정렬하고 근거 충족 여부를 판정한다", () => {
  const sorted = sortQaIssues([
    { createdAt: "2026-06-08T01:00:00Z", severity: "LOW", testIdentifier: "T-001" },
    { createdAt: "2026-06-08T01:05:00Z", severity: "HIGH", testIdentifier: "T-002" },
    { createdAt: "2026-06-08T01:02:00Z", severity: "HIGH", testIdentifier: "T-001" },
    { createdAt: "2026-06-08T01:03:00Z", severity: "MEDIUM", testIdentifier: "T-003" },
  ]);

  assert.deepEqual(
    sorted.map((item) => `${item.severity}:${item.testIdentifier}`),
    ["HIGH:T-001", "HIGH:T-002", "MEDIUM:T-003", "LOW:T-001"],
  );

  assert.equal(
    hasSufficientIssueEvidence({
      actualResult: "500 오류 발생",
      expectedResult: "저장 완료",
      reproductionSteps: "1. 버튼 클릭",
    }),
    true,
  );
  assert.equal(
    hasSufficientIssueEvidence({
      actualResult: "500 오류 발생",
      expectedResult: "",
      reproductionSteps: "1. 버튼 클릭",
    }),
    false,
  );
});

test("QA 조회 화면과 API는 권한 검사, 삭제된 증거 자료 차단, 로그 펼쳐보기 구조를 갖춘다", () => {
  const listPage = fs.readFileSync(path.join(frontendRoot, "src/app/qa-results/page.tsx"), "utf8");
  const detailPage = fs.readFileSync(path.join(frontendRoot, "src/app/qa-results/[qaRunId]/page.tsx"), "utf8");
  const artifactRoute = fs.readFileSync(
    path.join(frontendRoot, "src/app/api/qa-results/[qaRunId]/artifacts/[artifactId]/route.ts"),
    "utf8",
  );
  const internalIngestRoute = fs.readFileSync(
    path.join(frontendRoot, "src/app/api/internal/qa-runs/route.ts"),
    "utf8",
  );
  const detailComponent = fs.readFileSync(
    path.join(frontendRoot, "src/features/qa-results/qa-run-detail.tsx"),
    "utf8",
  );

  assert.match(listPage, /canUserViewQaResults/);
  assert.match(detailPage, /canUserViewQaResults/);
  assert.match(artifactRoute, /getAuthorizedQaViewerSession/);
  assert.match(artifactRoute, /if \(artifact\.deletedAt\)/);
  assert.match(artifactRoute, /status: 410/);
  assert.match(artifactRoute, /maskQaSensitiveText/);
  assert.match(internalIngestRoute, /authenticateInternalQaIngestRequest/);
  assert.match(detailComponent, /보관 기간 만료로 삭제됨/);
  assert.match(detailComponent, /로그 전문 펼쳐보기/);
  assert.match(detailComponent, /최종 QA 판단 근거로 충분하지 않습니다/);
});
