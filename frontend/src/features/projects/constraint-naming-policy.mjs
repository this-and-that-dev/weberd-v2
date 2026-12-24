export const constraintPolicyTypes = ["PRIMARY_KEY", "UNIQUE", "INDEX"];

export const constraintPolicyReservedTokens = [
  {
    value: "${TABLE}",
    description: "테이블 물리명",
  },
  {
    value: "${COLUMNS}",
    description: "선택한 컬럼명 조합",
  },
  {
    value: "${N:02d}",
    description: "인덱스 순번, 0 뒤 숫자로 자리수 지정",
  },
];

const defaultPolicyByType = {
  PRIMARY_KEY: { label: "PK", prefix: "PK", separator: "_" },
  UNIQUE: { label: "UK", prefix: "UK", separator: "_" },
  INDEX: { label: "INDEX", prefix: "IX", separator: "_" },
};

export function normalizeConstraintPolicyInput(prefix, separator) {
  return {
    prefix: String(prefix ?? "").trim() || "IX",
    separator: String(separator ?? "").trim() || "_",
  };
}

export function parseConstraintPolicyFormat(format, type) {
  const defaults = defaultPolicyByType[type] ?? defaultPolicyByType.INDEX;
  const value = String(format ?? "").trim();
  const tableTokenIndex = value.indexOf("${TABLE}");

  if (tableTokenIndex <= 0) {
    return {
      prefix: defaults.prefix,
      separator: defaults.separator,
    };
  }

  const beforeTableToken = value.slice(0, tableTokenIndex);
  const separator = beforeTableToken.slice(-1) || defaults.separator;
  const prefix = beforeTableToken.slice(0, -1).trim() || defaults.prefix;

  return {
    prefix,
    separator,
  };
}

export function buildConstraintPolicyPreviewFromFormat(format) {
  return replaceIndexToken(String(format ?? "")
    .replaceAll("${TABLE}", "USERS")
    .replaceAll("${COLUMNS}", "EMAIL"), 1);
}

export function buildConstraintPolicyRows(rules) {
  const ruleByType = new Map(rules.map((rule) => [rule.type, rule]));

  return constraintPolicyTypes.map((type) => {
    const defaults = defaultPolicyByType[type];
    const rule = ruleByType.get(type);
    const prefix = String(rule?.prefix ?? defaults.prefix).trim() || defaults.prefix;
    const separator = String(rule?.separator ?? defaults.separator).trim() || defaults.separator;
    const format = String(rule?.format ?? "").trim() || buildPolicyFormat(type, prefix, separator);

    return {
      type,
      label: defaults.label,
      prefix,
      separator,
      format,
      preview: buildConstraintPolicyPreviewFromFormat(format),
      exampleDescription: buildPolicyExampleDescription(type),
    };
  });
}

export function buildConstraintBulkRenamePlan(tables, rules) {
  const normalizedRules = buildConstraintPolicyRows(rules);
  const ruleByType = new Map(normalizedRules.map((rule) => [rule.type, rule]));

  return tables.flatMap((table) => {
    const usedNameKeys = new Set();
    const indexConstraints = table.constraints.filter((constraint) => constraint.type === "INDEX");

    return table.constraints.map((constraint) => {
      const rule = ruleByType.get(constraint.type);
      const columnNames = [...constraint.columns]
        .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
        .map((column) => column.name);
      const indexPosition = constraint.type === "INDEX"
        ? Math.max(1, indexConstraints.findIndex((indexConstraint) => indexConstraint.id === constraint.id) + 1)
        : 0;
      const nextName = makeUniqueConstraintName(
        buildConstraintNameFromRule(table.name, constraint.type, columnNames, indexPosition, rule),
        usedNameKeys,
      );

      return {
        constraintId: constraint.id,
        nextName,
      };
    });
  });
}

function buildPolicyFormat(type, prefix, separator) {
  if (type === "PRIMARY_KEY") {
    return [prefix, "${TABLE}"].filter(Boolean).join(separator);
  }

  if (type === "UNIQUE") {
    return [prefix, "${TABLE}"].filter(Boolean).join(separator);
  }

  return [prefix, "${TABLE}", "${N:02d}"].filter(Boolean).join(separator);
}

function buildConstraintNameFromRule(tableName, type, columnNames, indexPosition, rule) {
  const prefix = rule?.prefix ?? defaultPolicyByType[type]?.prefix ?? defaultPolicyByType.INDEX.prefix;
  const separator = rule?.separator ?? defaultPolicyByType[type]?.separator ?? defaultPolicyByType.INDEX.separator;
  const fallbackFormat = buildPolicyFormat(type, prefix, separator);
  const format = String(rule?.format ?? "").trim() || fallbackFormat;

  return replaceIndexToken(format
    .replaceAll("${TABLE}", tableName)
    .replaceAll("${COLUMNS}", columnNames.join(separator)), indexPosition);
}

function replaceIndexToken(format, indexPosition) {
  return String(format).replace(/\$\{N:0(\d+)d\}/g, (_token, width) => (
    String(indexPosition).padStart(Number(width), "0")
  ));
}

function makeUniqueConstraintName(baseName, usedNameKeys) {
  let nextName = baseName;
  let suffix = 2;

  while (usedNameKeys.has(normalizePolicyNameKey(nextName))) {
    nextName = `${baseName}_${suffix}`;
    suffix += 1;
  }

  usedNameKeys.add(normalizePolicyNameKey(nextName));

  return nextName;
}

function normalizePolicyNameKey(name) {
  return String(name).trim().toLocaleLowerCase("ko-KR");
}

function buildPolicyExampleDescription(type) {
  if (type === "PRIMARY_KEY") {
    return "테이블명 USERS 기준으로 PK 이름을 생성합니다.";
  }

  if (type === "UNIQUE") {
    return "테이블명 USERS 기준으로 UK 이름을 생성합니다.";
  }

  return "테이블명 USERS와 인덱스 순번 01 기준으로 INDEX 이름을 생성합니다.";
}
