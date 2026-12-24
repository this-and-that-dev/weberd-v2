const visibleTypeMap = new Map([
  ["feat", "feature"],
  ["fix", "fix"],
  ["perf", "improvement"],
  ["refactor", "improvement"],
  ["style", "improvement"],
]);

const sectionTitles = new Map([
  ["feature", "새 기능"],
  ["improvement", "개선"],
  ["fix", "버그 수정"],
]);

const sectionOrder = ["feature", "improvement", "fix"];

const scopeLabels = new Map([
  ["auth", "인증"],
  ["projects", "프로젝트"],
  ["folders", "업무 폴더"],
  ["erd", "ERD 편집기"],
  ["editor", "ERD 편집기"],
  ["tables", "테이블"],
  ["columns", "컬럼"],
  ["relationships", "관계"],
  ["import", "가져오기"],
  ["export", "내보내기"],
  ["feedback", "피드백"],
  ["intro", "소개 페이지"],
]);

const hiddenFilePathPattern =
  /(?:[^\s,)]+\/)?(?:frontend|backend|src|app|server|docs|prisma|scripts|lib|components|features)\/[^\s,)]+/gi;
const fileNamePattern = /\b[\w.-]+\.(?:mjs|js|jsx|ts|tsx|json|md|sql|prisma|css|scss|html)\b/gi;
const feedbackIdPattern = /#?\bFB-\d+\b/gi;
const commitHashPattern = /\b[0-9a-f]{7,40}\b/gi;
const sensitiveWordPattern =
  /\b(?:access[-_ ]?token|refresh[-_ ]?token|token|session|password|passwd|secret|api[-_ ]?key)\b(?:\s*[:=]?\s*[^\s,.)]+)?/gi;

export function parseConventionalCommit(raw) {
  if (typeof raw !== "string") {
    return null;
  }

  const match = raw.trim().match(/^([a-z]+)(?:\(([^)]+)\))?!?:\s+(.+)$/);
  if (!match) {
    return null;
  }

  return {
    raw,
    scope: match[2] ?? null,
    summary: match[3].trim(),
    type: match[1],
  };
}

export function buildReleaseFromCommits({ branchName = null, commits, feedbackItems = [], releasedAt, version }) {
  const parsedCommits = commits
    .map((commit) => parseCommitInput(commit, branchName))
    .filter(Boolean);
  const connections = connectFeedbackToCommits({ commits: parsedCommits, feedbackItems });
  const grouped = new Map(sectionOrder.map((sectionType) => [sectionType, []]));
  const relatedFeedbackIds = new Set();

  for (const commit of parsedCommits) {
    const sectionType = visibleTypeMap.get(commit.type);
    if (!sectionType) {
      continue;
    }

    const connectedFeedback = connections.get(commit.raw) ?? [];
    for (const feedback of connectedFeedback) {
      if (feedback.id) {
        relatedFeedbackIds.add(String(feedback.id));
      }
    }
    grouped.get(sectionType).push(createReleaseSentence(commit, connectedFeedback));
  }

  const sections = sectionOrder
    .map((type) => ({
      type,
      title: sectionTitles.get(type),
      items: dedupe(grouped.get(type) ?? []),
    }))
    .filter((section) => section.items.length > 0);

  return {
    version,
    releasedAt,
    title: createReleaseTitle(sections),
    summary: createReleaseSummary(sections),
    sections,
    relatedFeedbackIds: Array.from(relatedFeedbackIds),
  };
}

export function connectFeedbackToCommits({ commits, feedbackItems = [] }) {
  const eligibleFeedback = feedbackItems.filter(isResolvedFeedback);
  const connections = new Map();

  for (const commitInput of commits) {
    const commit = parseCommitInput(commitInput);
    if (!commit) {
      continue;
    }

    const explicitMatches = eligibleFeedback.filter((feedback) => {
      const feedbackId = String(feedback.id ?? "").trim();
      if (!feedbackId) {
        return false;
      }

      return new RegExp(`(?:#|\\b)${escapeRegExp(feedbackId)}\\b`, "i").test(
        `${commit.raw} ${commit.branchName ?? ""}`,
      );
    });

    connections.set(
      commit.raw,
      explicitMatches.length > 0
        ? explicitMatches
        : eligibleFeedback.filter((feedback) => hasConservativeFeedbackMatch(commit, feedback)),
    );
  }

  return connections;
}

export function sanitizeReleaseItemText(value) {
  return String(value ?? "")
    .replace(hiddenFilePathPattern, " ")
    .replace(fileNamePattern, " ")
    .replace(feedbackIdPattern, " ")
    .replace(commitHashPattern, " ")
    .replace(sensitiveWordPattern, "민감 정보")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
}

function parseCommitInput(commit, defaultBranchName = null) {
  if (typeof commit === "string") {
    const parsed = parseConventionalCommit(commit);
    return parsed ? { ...parsed, branchName: defaultBranchName } : null;
  }

  if (!commit || typeof commit.raw !== "string" || typeof commit.type !== "string") {
    return null;
  }

  return {
    raw: commit.raw,
    branchName: commit.branchName ?? defaultBranchName,
    scope: commit.scope ?? null,
    summary: String(commit.summary ?? ""),
    type: commit.type,
  };
}

function createReleaseSentence(commit, connectedFeedback = []) {
  const scopeLabel = commit.scope ? scopeLabels.get(commit.scope) : null;
  const summary = sanitizeReleaseItemText(commit.summary);
  const subject = scopeLabel ? `${scopeLabel}에서 ` : "";
  const hasFeedbackContext = connectedFeedback.length > 0;
  const detail =
    hasFeedbackContext && commit.type === "fix" ? cleanFeedbackCommitSummary(summary) : summary;
  const feedbackContext =
    hasFeedbackContext && commit.type === "fix" ? createFeedbackContext(detail) : "";

  if (commit.type === "feat") {
    return ensureSentence(`${subject}${detail} 기능을 사용할 수 있도록 추가했습니다.`);
  }

  if (commit.type === "fix") {
    return ensureSentence(
      `${subject}${feedbackContext}${detail} 문제가 더 안정적으로 처리되도록 수정했습니다.`,
    );
  }

  return ensureSentence(`${subject}${detail} 동작을 더 안정적으로 개선했습니다.`);
}

function cleanFeedbackCommitSummary(summary) {
  return (
    summary
      .replace(/제보/g, " ")
      .replace(/\s+/g, " ")
      .trim() || summary
  );
}

function createFeedbackContext(detail) {
  const context = detail
    .replace(/처리|수정|개선|반영|적용/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return context ? `제보된 ${context} 흐름을 참고해 ` : "제보된 흐름을 참고해 ";
}

function createReleaseTitle(sections) {
  if (sections.length === 0) {
    return "내부 안정화";
  }

  return sections.map((section) => section.title).join(" 및 ");
}

function createReleaseSummary(sections) {
  const itemCount = sections.reduce((count, section) => count + section.items.length, 0);
  if (itemCount === 0) {
    return "내부 안정화 작업을 반영했습니다.";
  }

  return `${sections.map((section) => section.title).join(", ")} 항목 ${itemCount}건을 반영했습니다.`;
}

function hasConservativeFeedbackMatch(commit, feedback) {
  const scopeLabel = commit.scope ? scopeLabels.get(commit.scope) : null;
  const hasScopeMatch = Boolean(scopeLabel && String(feedback.routeLabel ?? "").includes(scopeLabel));
  if (!hasScopeMatch) {
    return false;
  }

  const feedbackKeywords = getKeywords(feedback.title);
  if (feedbackKeywords.length === 0) {
    return false;
  }

  const searchableCommit = `${commit.summary} ${commit.scope ?? ""}`;
  return feedbackKeywords.some((keyword) => searchableCommit.includes(keyword));
}

function getKeywords(value) {
  return sanitizeReleaseItemText(value)
    .split(/[\s,./()[\]{}'"`~!?:;]+/u)
    .map((keyword) => keyword.trim())
    .filter((keyword) => keyword.length >= 2)
    .filter((keyword) => !["에서", "으로", "하면", "후", "이전", "내용", "다시"].includes(keyword));
}

function isResolvedFeedback(feedback) {
  if (!feedback) {
    return false;
  }

  const status = String(feedback.status ?? "").toUpperCase();
  return status === "RESOLVED" || Boolean(feedback.resolvedAt);
}

function ensureSentence(value) {
  const sanitized = sanitizeReleaseItemText(value).trim();
  return sanitized.endsWith(".") ? sanitized : `${sanitized}.`;
}

function dedupe(items) {
  return Array.from(new Set(items.filter(Boolean)));
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
