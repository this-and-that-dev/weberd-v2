import assert from "node:assert/strict";
import test from "node:test";
import {
  FEEDBACK_ATTACHMENT_MAX_FILES,
  FEEDBACK_ATTACHMENT_MAX_IMAGE_BYTES,
  FEEDBACK_ATTACHMENT_MAX_TOTAL_BYTES,
  getFeedbackAttachmentCleanupCutoff,
  getFeedbackContextFromPathname,
  getFeedbackContextFromUrl,
  getFeedbackDefaultLocation,
  getFeedbackRouteLabel,
  validateFeedbackAttachmentFiles,
} from "./feedback-policy.mjs";

function imageFile(name, size, type = "image/png") {
  return {
    name,
    size,
    type,
  };
}

test("accepts up to five supported image attachments within total size", () => {
  const files = [
    imageFile("one.png", 1024),
    imageFile("two.jpg", 2048, "image/jpeg"),
    imageFile("three.jpeg", 2048, "image/jpeg"),
    imageFile("four.webp", 2048, "image/webp"),
    imageFile("five.gif", 2048, "image/gif"),
  ];

  assert.deepEqual(validateFeedbackAttachmentFiles(files), {
    ok: true,
    errors: [],
  });
  assert.equal(FEEDBACK_ATTACHMENT_MAX_FILES, 5);
  assert.equal(FEEDBACK_ATTACHMENT_MAX_IMAGE_BYTES, 10 * 1024 * 1024);
  assert.equal(FEEDBACK_ATTACHMENT_MAX_TOTAL_BYTES, 30 * 1024 * 1024);
});

test("rejects unsupported file type, too many files, and oversized totals", () => {
  const tooMany = Array.from({ length: 6 }, (_, index) => imageFile(`image-${index}.png`, 1024));
  const invalidType = [imageFile("screen.txt", 1024, "text/plain")];
  const oversizedImage = [imageFile("large.png", 11 * 1024 * 1024)];
  const oversizedTotal = [
    imageFile("a.png", 10 * 1024 * 1024),
    imageFile("b.png", 10 * 1024 * 1024),
    imageFile("c.png", 10 * 1024 * 1024),
    imageFile("d.png", 1),
  ];

  assert.deepEqual(validateFeedbackAttachmentFiles(tooMany), {
    ok: false,
    errors: ["첨부파일은 최대 5개까지 등록할 수 있습니다."],
  });
  assert.deepEqual(validateFeedbackAttachmentFiles(invalidType), {
    ok: false,
    errors: ["이미지 파일만 첨부할 수 있습니다. 지원 형식: png, jpg, jpeg, webp, gif"],
  });
  assert.deepEqual(validateFeedbackAttachmentFiles(oversizedImage), {
    ok: false,
    errors: ["이미지 파일은 1개당 최대 10MB까지 첨부할 수 있습니다."],
  });
  assert.deepEqual(validateFeedbackAttachmentFiles(oversizedTotal), {
    ok: false,
    errors: ["첨부파일 전체 용량은 최대 30MB까지 등록할 수 있습니다."],
  });
});

test("maps known application paths to feedback route labels", () => {
  assert.equal(getFeedbackRouteLabel("/dashboard"), "대시보드");
  assert.equal(getFeedbackRouteLabel("/projects"), "프로젝트 목록");
  assert.equal(getFeedbackRouteLabel("/projects/cuid123"), "프로젝트 작업 화면");
  assert.equal(getFeedbackRouteLabel("/projects/cuid123/edit"), "프로젝트 설정");
  assert.equal(getFeedbackRouteLabel("/feedback"), "피드백 목록");
  assert.equal(getFeedbackRouteLabel("/profile"), "기타");
});

test("returns a default feedback location only for recognizable working pages", () => {
  assert.equal(getFeedbackDefaultLocation("/dashboard"), "대시보드");
  assert.equal(getFeedbackDefaultLocation("/projects"), "프로젝트 목록");
  assert.equal(getFeedbackDefaultLocation("/projects/cuid123"), "프로젝트 작업 화면");
  assert.equal(getFeedbackDefaultLocation("/projects/cuid123/edit"), "프로젝트 설정");
  assert.equal(getFeedbackDefaultLocation("/feedback"), null);
  assert.equal(getFeedbackDefaultLocation("/profile"), null);
});

test("extracts project feedback context from project paths", () => {
  assert.deepEqual(getFeedbackContextFromPathname("/projects/cuid123"), {
    diagramId: null,
    folderId: null,
    projectId: "cuid123",
    tableId: null,
  });
  assert.deepEqual(getFeedbackContextFromPathname("/projects/cuid123/folders/folder456"), {
    diagramId: null,
    folderId: "folder456",
    projectId: "cuid123",
    tableId: null,
  });
  assert.deepEqual(getFeedbackContextFromPathname("/dashboard"), {
    diagramId: null,
    folderId: null,
    projectId: null,
    tableId: null,
  });
});

test("extracts folder and diagram feedback context from project query params", () => {
  assert.deepEqual(getFeedbackContextFromUrl("/projects/cuid123", "folderId=folder456&diagramId=diagram789&tableId=table000"), {
    diagramId: "diagram789",
    folderId: "folder456",
    projectId: "cuid123",
    tableId: "table000",
  });
  assert.deepEqual(getFeedbackContextFromUrl("/projects/cuid123/folders/folder456", ""), {
    diagramId: null,
    folderId: "folder456",
    projectId: "cuid123",
    tableId: null,
  });
});

test("calculates cleanup cutoff from resolvedAt for resolved feedback and createdAt otherwise", () => {
  const createdAt = new Date("2026-05-01T00:00:00.000Z");
  const resolvedAt = new Date("2026-05-10T00:00:00.000Z");

  assert.equal(
    getFeedbackAttachmentCleanupCutoff({
      createdAt,
      resolvedAt,
      status: "RESOLVED",
    }).toISOString(),
    "2026-06-09T00:00:00.000Z",
  );
  assert.equal(
    getFeedbackAttachmentCleanupCutoff({
      createdAt,
      resolvedAt: null,
      status: "REVIEWING",
    }).toISOString(),
    "2026-10-28T00:00:00.000Z",
  );
});
