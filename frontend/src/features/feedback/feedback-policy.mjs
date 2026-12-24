export const FEEDBACK_ATTACHMENT_MAX_FILES = 5;
export const FEEDBACK_ATTACHMENT_MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const FEEDBACK_ATTACHMENT_MAX_TOTAL_BYTES = 30 * 1024 * 1024;

const allowedExtensions = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const allowedMimeTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

export function validateFeedbackAttachmentFiles(files) {
  const errors = [];

  if (files.length > FEEDBACK_ATTACHMENT_MAX_FILES) {
    errors.push("첨부파일은 최대 5개까지 등록할 수 있습니다.");
  }

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  if (totalSize > FEEDBACK_ATTACHMENT_MAX_TOTAL_BYTES) {
    errors.push("첨부파일 전체 용량은 최대 30MB까지 등록할 수 있습니다.");
  }

  for (const file of files) {
    const extension = getFileExtension(file.name);
    const isAllowedExtension = allowedExtensions.has(extension);
    const isAllowedMimeType = allowedMimeTypes.has(file.type);

    if (!isAllowedExtension || !isAllowedMimeType) {
      errors.push("이미지 파일만 첨부할 수 있습니다. 지원 형식: png, jpg, jpeg, webp, gif");
      break;
    }

    if (file.size > FEEDBACK_ATTACHMENT_MAX_IMAGE_BYTES) {
      errors.push("이미지 파일은 1개당 최대 10MB까지 첨부할 수 있습니다.");
      break;
    }
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}

export function getFeedbackRouteLabel(pathname) {
  if (pathname === "/dashboard") {
    return "대시보드";
  }

  if (pathname === "/projects") {
    return "프로젝트 목록";
  }

  if (/^\/projects\/[^/]+\/edit/.test(pathname)) {
    return "프로젝트 설정";
  }

  if (/^\/projects\/[^/]+/.test(pathname)) {
    return "프로젝트 작업 화면";
  }

  if (pathname.startsWith("/feedback")) {
    return "피드백 목록";
  }

  return "기타";
}

export function getFeedbackDefaultLocation(pathname) {
  const routeLabel = getFeedbackRouteLabel(pathname);
  return routeLabel === "기타" || routeLabel === "피드백 목록" ? null : routeLabel;
}

export function getFeedbackContextFromPathname(pathname) {
  const segments = pathname.split("/").filter(Boolean).map((segment) => decodeURIComponent(segment));
  const projectId = segments[0] === "projects" && segments[1] ? segments[1] : null;
  const folderId = projectId && segments[2] === "folders" && segments[3] ? segments[3] : null;

  return {
    diagramId: null,
    folderId,
    projectId,
    tableId: null,
  };
}

export function getFeedbackContextFromUrl(pathname, search = "") {
  const pathnameContext = getFeedbackContextFromPathname(pathname);
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const folderId = params.get("folderId") || pathnameContext.folderId;
  const diagramId = params.get("diagramId") || pathnameContext.diagramId;
  const tableId = params.get("tableId") || pathnameContext.tableId;

  return {
    diagramId,
    folderId,
    projectId: pathnameContext.projectId,
    tableId,
  };
}

export function getFeedbackAttachmentCleanupCutoff({ createdAt, resolvedAt, status }) {
  const basis = status === "RESOLVED" && resolvedAt ? resolvedAt : createdAt;
  const days = status === "RESOLVED" && resolvedAt ? 30 : 180;
  const cutoff = new Date(basis.getTime());
  cutoff.setUTCDate(cutoff.getUTCDate() + days);

  return cutoff;
}

function getFileExtension(fileName) {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? parts.at(-1) ?? "" : "";
}
