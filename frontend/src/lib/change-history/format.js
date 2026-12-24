const targetTypeLabels = {
  PROJECT: "프로젝트",
  FOLDER: "업무 폴더",
  DIAGRAM: "ERD 문서",
  TABLE: "테이블",
  COLUMN: "컬럼",
  RELATIONSHIP: "관계",
  CONSTRAINT: "제약조건",
};

const actionTypeLabels = {
  CREATE: "생성",
  UPDATE: "수정",
  DELETE: "삭제",
  REORDER: "정렬 변경",
  MOVE: "이동",
  RESIZE: "크기 조절",
};

const fieldLabels = {
  name: "이름",
  description: "설명",
  displayName: "표시명",
  secondaryName: "보조명",
  type: "타입",
  length: "길이",
  precision: "소수점",
  scale: "소수점",
  notNull: "NOT NULL",
  defaultValue: "기본값",
  isPrimaryKey: "PK",
  isUnique: "UK",
  isIndexed: "INDEX",
  positionX: "X 위치",
  positionY: "Y 위치",
  width: "너비",
  height: "높이",
  sortOrder: "순서",
  columns: "컬럼",
  dbmsAttributes: "DBMS 추가 속성",
  expression: "표현식",
  foreignKey: "외래키",
  kind: "종류",
  referenced: "참조 대상",
};

function getTargetTypeLabel(type) {
  return targetTypeLabels[type] ?? type;
}

function getActionTypeLabel(type) {
  return actionTypeLabels[type] ?? type;
}

function formatChangeValue(value) {
  if (value === null || value === undefined || value === "") {
    return "없음";
  }

  if (typeof value === "string") {
    return value.includes("[object Object]") ? value.replaceAll("[object Object]", "객체 값") : value;
  }

  if (typeof value === "boolean") {
    return value ? "예" : "아니오";
  }

  if (Array.isArray(value)) {
    return value.length > 0 ? value.map(formatChangeValue).join(", ") : "없음";
  }

  if (typeof value === "object") {
    return formatChangeObjectValue(value);
  }

  return String(value);
}

function formatChangeObjectValue(value) {
  const entries = Object.entries(value).filter(([, entryValue]) => entryValue !== undefined);

  if (entries.length === 0) {
    return "없음";
  }

  const primaryEntry = entries.find(([key]) => key === "name" || key === "kind");

  if (primaryEntry) {
    const detailText = entries
      .filter(([key]) => key !== primaryEntry[0])
      .map(([key, entryValue]) => `${fieldLabels[key] ?? key}: ${formatChangeValue(entryValue)}`)
      .join("; ");

    return detailText ? `${formatChangeValue(primaryEntry[1])} (${detailText})` : formatChangeValue(primaryEntry[1]);
  }

  return entries
    .map(([key, entryValue]) => `${fieldLabels[key] ?? key}: ${formatChangeValue(entryValue)}`)
    .join("; ");
}

function normalizeChangeValue(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  return value;
}

function isSameChangeValue(before, after) {
  return JSON.stringify(normalizeChangeValue(before)) === JSON.stringify(normalizeChangeValue(after));
}

function buildChangeRows(before, after) {
  const beforeValue = before && typeof before === "object" && !Array.isArray(before) ? before : {};
  const afterValue = after && typeof after === "object" && !Array.isArray(after) ? after : {};
  const keys = Array.from(new Set([...Object.keys(beforeValue), ...Object.keys(afterValue)]));

  return keys
    .filter((key) => !isSameChangeValue(beforeValue[key], afterValue[key]))
    .map((key) => ({
      key,
      label: fieldLabels[key] ?? key,
      before: formatChangeValue(beforeValue[key]),
      after: formatChangeValue(afterValue[key]),
    }));
}

module.exports = {
  actionTypeLabels,
  buildChangeRows,
  fieldLabels,
  formatChangeValue,
  getActionTypeLabel,
  getTargetTypeLabel,
  targetTypeLabels,
};
