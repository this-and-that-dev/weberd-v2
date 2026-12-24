import type { FeedbackSeverity, FeedbackStatus, FeedbackType } from "@prisma/client";

export const feedbackTypeLabels: Record<FeedbackType, string> = {
  BUG: "버그",
  FEATURE_REQUEST: "개선 요청",
  OTHER: "기타",
};

export const feedbackStatusLabels: Record<FeedbackStatus, string> = {
  NEW: "신규",
  ON_HOLD: "보류",
  RESOLVED: "처리 완료",
  REVIEWING: "검토 중",
};

export const feedbackSeverityLabels: Record<FeedbackSeverity, string> = {
  HIGH: "높음",
  LOW: "낮음",
  MEDIUM: "보통",
  URGENT: "긴급",
};

export const feedbackSeverityIconNames: Record<FeedbackSeverity, "Circle" | "CircleAlert" | "Siren" | "TriangleAlert"> = {
  HIGH: "TriangleAlert",
  LOW: "Circle",
  MEDIUM: "CircleAlert",
  URGENT: "Siren",
};

export const feedbackTypeIconNames: Record<FeedbackType, "Bug" | "Lightbulb" | "MessageSquare"> = {
  BUG: "Bug",
  FEATURE_REQUEST: "Lightbulb",
  OTHER: "MessageSquare",
};

export function formatFeedbackDate(date: Date | string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
  }).format(new Date(date));
}

export function formatFeedbackTimelineDate(date: Date | string, now: Date | string = new Date()) {
  const target = getSeoulDateParts(new Date(date));
  const current = getSeoulDateParts(new Date(now));
  const time = new Intl.DateTimeFormat("ko-KR", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
  }).format(new Date(date));

  if (target.dateKey === current.dateKey) {
    return time;
  }

  if (target.dateKey === getPreviousSeoulDateKey(new Date(now))) {
    return `어제 ${time}`;
  }

  if (target.year === current.year) {
    return `${target.month}. ${target.day}. ${time}`;
  }

  return `${target.year}. ${target.month}. ${target.day}. ${time}`;
}

function getSeoulDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "numeric",
    month: "numeric",
    timeZone: "Asia/Seoul",
    year: "numeric",
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);

  return {
    dateKey: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    day,
    month,
    year,
  };
}

function getPreviousSeoulDateKey(date: Date) {
  const previousDate = new Date(date);
  previousDate.setUTCDate(previousDate.getUTCDate() - 1);

  return getSeoulDateParts(previousDate).dateKey;
}

export function formatFeedbackReviewValue(value: string | null | undefined, label: string) {
  const content = stripFeedbackReviewMetaLines(value?.trim());

  if (!content) {
    return null;
  }

  const labels = getFeedbackReviewValueLabels(label);

  for (const reviewLabel of labels) {
    const normalized = stripFeedbackReviewValueLabel(content, reviewLabel);

    if (normalized !== content) {
      return stripFeedbackReviewNestedSections(normalized, label) || null;
    }
  }

  return stripFeedbackReviewNestedSections(content, label) || null;
}

function stripFeedbackReviewMetaLines(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  return value
    .split(/\r?\n/)
    .filter((line) => !/^\s*(?:검토\s*)?기준\s*문서\s*(?::|：|-)/.test(line))
    .join("\n")
    .trim();
}

function getFeedbackReviewValueLabels(label: string) {
  if (label === "수정 방향/결과") {
    return ["수정 방향/결과", "수정 방향"];
  }

  return [label];
}

function stripFeedbackReviewValueLabel(value: string, label: string) {
  const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  return value.replace(new RegExp(`^${escapedLabel}\\s*(?::|：|-|\\n)\\s*`), "").trim();
}

function stripFeedbackReviewNestedSections(value: string, label: string) {
  if (label !== "수정 방향/결과") {
    return value.trim();
  }

  return stripFeedbackReviewInlineSections(stripFeedbackReviewSections(value, ["진행 기준 요약"]), ["진행 기준 요약"]);
}

function stripFeedbackReviewSections(value: string, sectionLabels: string[]) {
  const result: string[] = [];
  let isSkippingSection = false;

  for (const line of value.split(/\r?\n/)) {
    if (matchesFeedbackReviewSectionHeading(line, sectionLabels)) {
      isSkippingSection = true;
      continue;
    }

    if (isSkippingSection && matchesFeedbackReviewSectionHeading(line, feedbackReviewSectionLabels)) {
      isSkippingSection = false;
    }

    if (!isSkippingSection) {
      result.push(line);
    }
  }

  return result.join("\n").trim();
}

const feedbackReviewSectionLabels = ["기획서 기준 불일치", "수정 방향/결과", "수정 방향", "진행 기준 요약", "기준 문서"];

function matchesFeedbackReviewSectionHeading(line: string, labels: string[]) {
  return labels.some((label) => {
    const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    return new RegExp(`^\\s*${escapedLabel}\\s*(?::|：|-|$)`).test(line);
  });
}

function stripFeedbackReviewInlineSections(value: string, sectionLabels: string[]) {
  const pattern = sectionLabels
    .map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");

  return value.replace(new RegExp(`(?:\\s|^)(?:${pattern})\\s*(?::|：|-)\\s*[\\s\\S]*$`), "").trim();
}

export type UserAgentSummary = {
  browser: string | null;
  deviceType: string | null;
  operatingSystem: string | null;
  summary: string | null;
};

export function formatUserAgentSummary(userAgent?: string | null): UserAgentSummary {
  const value = userAgent?.trim();

  if (!value) {
    return {
      browser: null,
      deviceType: null,
      operatingSystem: null,
      summary: null,
    };
  }

  const browser = parseBrowser(value);
  const operatingSystem = parseOperatingSystem(value);
  const deviceType = parseDeviceType(value);

  return {
    browser,
    deviceType,
    operatingSystem,
    summary: [browser, operatingSystem, deviceType].join(" · "),
  };
}

function parseBrowser(userAgent: string) {
  const edge = userAgent.match(/Edg\/(\d+)/);
  if (edge) {
    return `Edge ${edge[1]}`;
  }

  const chrome = userAgent.match(/Chrome\/(\d+)/);
  if (chrome) {
    return `Chrome ${chrome[1]}`;
  }

  const firefox = userAgent.match(/Firefox\/(\d+)/);
  if (firefox) {
    return `Firefox ${firefox[1]}`;
  }

  const safari = userAgent.match(/Version\/(\d+(?:\.\d+)?)[\s\S]+Safari\//);
  if (safari) {
    return `Safari ${safari[1]}`;
  }

  return "알 수 없음";
}

function parseOperatingSystem(userAgent: string) {
  const ios = userAgent.match(/(?:CPU iPhone OS|CPU OS) ([\d_]+)/);
  if (ios) {
    return `iOS ${ios[1].replaceAll("_", ".")}`;
  }

  const macos = userAgent.match(/Mac OS X ([\d_]+)/);
  if (macos) {
    return `macOS ${macos[1].replaceAll("_", ".")}`;
  }

  const android = userAgent.match(/Android ([\d.]+)/);
  if (android) {
    return `Android ${android[1]}`;
  }

  const windows = userAgent.match(/Windows NT ([\d.]+)/);
  if (windows) {
    return `Windows ${windows[1]}`;
  }

  if (userAgent.includes("Linux")) {
    return "Linux";
  }

  return "알 수 없음";
}

function parseDeviceType(userAgent: string) {
  if (/iPad|Tablet/i.test(userAgent)) {
    return "태블릿";
  }

  if (/Mobile|iPhone|Android/i.test(userAgent)) {
    return "모바일";
  }

  if (/Macintosh|Windows NT|Linux/i.test(userAgent)) {
    return "데스크톱";
  }

  return "알 수 없음";
}
