import assert from "node:assert/strict";
import test from "node:test";

import {
  buildReleaseFromCommits,
  connectFeedbackToCommits,
  parseConventionalCommit,
  sanitizeReleaseItemText,
} from "./release-notes-format.mjs";

test("parses conventional commits into type, scope, summary, and raw", () => {
  assert.deepEqual(parseConventionalCommit("fix(import): 가져오기 컬럼 검증과 타입 보정 적용"), {
    raw: "fix(import): 가져오기 컬럼 검증과 타입 보정 적용",
    scope: "import",
    summary: "가져오기 컬럼 검증과 타입 보정 적용",
    type: "fix",
  });

  assert.equal(parseConventionalCommit("내부 문서 정리"), null);
});

test("builds user-facing release sections and hides internal commit types", () => {
  const release = buildReleaseFromCommits({
    commits: [
      "feat(feedback): 제보 첨부파일 등록 추가",
      "fix(projects): 생성 후 화면 갱신 반영",
      "refactor(columns): 신규 컬럼 드래그 처리 정리",
      "docs(readme): 내부 문서 정리",
      "chore(ci): 빌드 캐시 조정",
    ],
    feedbackItems: [],
    releasedAt: "2026-05-29T00:00:00.000Z",
    version: "v0.8.3",
  });

  assert.equal(release.version, "v0.8.3");
  assert.equal(release.sections.length, 3);
  assert.deepEqual(
    release.sections.map((section) => section.type),
    ["feature", "improvement", "fix"],
  );
  assert.match(release.sections[0].items[0], /피드백|제보/);
  assert.equal(
    release.sections[0].items[0],
    "피드백에서 제보 첨부파일 등록 추가 기능을 사용할 수 있도록 추가했습니다.",
  );
  assert.equal(
    release.sections[1].items[0],
    "컬럼에서 신규 컬럼 드래그 처리 정리 동작을 더 안정적으로 개선했습니다.",
  );
  assert.match(release.sections[2].items[0], /프로젝트/);
  assert.equal(
    release.sections[2].items[0],
    "프로젝트에서 생성 후 화면 갱신 반영 문제가 더 안정적으로 처리되도록 수정했습니다.",
  );
  assert.doesNotMatch(JSON.stringify(release), /docs\(readme\)|chore\(ci\)|빌드 캐시/);
});

test("connects resolved feedback by explicit feedback id without malformed feedback title text", () => {
  const commits = [
    {
      raw: "fix(projects): 저장 실패 제보 #FB-42 처리",
      scope: "projects",
      summary: "저장 실패 제보 #FB-42 처리",
      type: "fix",
    },
  ];
  const feedbackItems = [
    {
      id: "FB-42",
      title: "프로젝트 저장 후 이전 내용이 다시 보입니다.",
      type: "BUG",
      routeLabel: "프로젝트 작업 화면",
      status: "RESOLVED",
      resolvedAt: "2026-05-29T00:00:00.000Z",
    },
  ];
  const connections = connectFeedbackToCommits({
    commits,
    feedbackItems,
  });
  const release = buildReleaseFromCommits({
    commits,
    feedbackItems,
    releasedAt: "2026-05-29T00:00:00.000Z",
    version: "v0.8.3",
  });

  assert.equal(connections.get("fix(projects): 저장 실패 제보 #FB-42 처리")?.[0].id, "FB-42");
  assert.deepEqual(release.relatedFeedbackIds, ["FB-42"]);
  assert.equal(
    release.sections[0].items[0],
    "프로젝트에서 제보된 저장 실패 흐름을 참고해 저장 실패 처리 문제가 더 안정적으로 처리되도록 수정했습니다.",
  );
  assert.doesNotMatch(release.sections[0].items[0], /다시 문제가/);
  assert.doesNotMatch(release.sections[0].items[0], /프로젝트에서 프로젝트/);
  assert.doesNotMatch(release.sections[0].items[0], /FB-42|#/);
});

test("connects resolved feedback by branch name when commit subject has no feedback id", () => {
  const release = buildReleaseFromCommits({
    branchName: "fix/FB-42-save-refresh",
    commits: ["fix(projects): 저장 실패 처리"],
    feedbackItems: [
      {
        id: "FB-42",
        title: "프로젝트 저장 후 이전 내용이 다시 보입니다.",
        type: "BUG",
        routeLabel: "프로젝트 작업 화면",
        status: "RESOLVED",
        resolvedAt: "2026-05-29T00:00:00.000Z",
      },
    ],
    releasedAt: "2026-05-29T00:00:00.000Z",
    version: "v0.8.3",
  });

  assert.deepEqual(release.relatedFeedbackIds, ["FB-42"]);
  assert.doesNotMatch(JSON.stringify(release.sections), /FB-42|fix\/FB-42/);
});

test("does not expose commit hashes, feedback ids, file names, tokens, or raw secrets", () => {
  const text = sanitizeReleaseItemText(
    "fix(auth): token abcdef1234567890 저장 수정 #FB-42 in frontend/src/server/auth/session.ts password hunter2",
  );

  assert.doesNotMatch(text, /abcdef1234567890/);
  assert.doesNotMatch(text, /#FB-42/);
  assert.doesNotMatch(text, /frontend\/src/);
  assert.doesNotMatch(text, /session\.ts/);
  assert.doesNotMatch(text, /token|password|hunter2/i);
});

test("does not leave parent fragments from absolute or prefixed internal paths", () => {
  const text = sanitizeReleaseItemText(
    "fix(auth): /Users/kang/projects/weberd/frontend/src/server/auth/session.ts and packages/frontend/src/server/auth/session.ts 수정",
  );

  assert.doesNotMatch(text, /\/Users\/kang\/projects\/weberd/);
  assert.doesNotMatch(text, /packages\//);
  assert.doesNotMatch(text, /frontend\/src|src\/server|session\.ts/);
});
