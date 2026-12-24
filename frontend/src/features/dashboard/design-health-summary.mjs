const MAX_VISIBLE_CATEGORIES = 3;
const MAX_VISIBLE_ITEMS = 3;

const healthCategoryDefinitions = [
  {
    key: "missingPrimaryKeyTables",
    label: "PK 없는 테이블",
    description: "기본키로 표시된 컬럼이 없는 테이블입니다.",
  },
  {
    key: "emptyTables",
    label: "컬럼 없는 테이블",
    description: "아직 컬럼이 정의되지 않은 테이블입니다.",
  },
  {
    key: "isolatedTables",
    label: "관계 없는 테이블",
    description: "다른 테이블과 연결된 관계가 없는 테이블입니다.",
  },
  {
    key: "missingTableDescriptions",
    label: "설명 없는 테이블",
    description: "테이블 설명이 비어 있습니다.",
  },
  {
    key: "missingColumnDescriptions",
    label: "설명 없는 컬럼",
    description: "컬럼 설명이 비어 있습니다.",
  },
];

const emptySummary = {
  missingPrimaryKeyTables: 0,
  emptyTables: 0,
  isolatedTables: 0,
  missingDescriptions: 0,
};

export function buildDashboardDesignHealth(projects) {
  const projectHealthItems = projects
    .map((project) => buildProjectHealth(project))
    .filter((projectHealth) => projectHealth.issueCount > 0);

  return {
    totalIssueCount: projectHealthItems.reduce((sum, projectHealth) => sum + projectHealth.issueCount, 0),
    summary: projectHealthItems.reduce(
      (summary, projectHealth) => ({
        missingPrimaryKeyTables: summary.missingPrimaryKeyTables + projectHealth.summary.missingPrimaryKeyTables,
        emptyTables: summary.emptyTables + projectHealth.summary.emptyTables,
        isolatedTables: summary.isolatedTables + projectHealth.summary.isolatedTables,
        missingDescriptions: summary.missingDescriptions + projectHealth.summary.missingDescriptions,
      }),
      { ...emptySummary },
    ),
    projects: projectHealthItems,
  };
}

function buildProjectHealth(project) {
  const categoryItems = createEmptyCategoryItems();

  for (const folder of project.folders) {
    for (const diagram of folder.diagrams) {
      for (const table of diagram.tables) {
        const tableName = getTableDisplayName(table);

        if (!table.columns.some((column) => column.isPrimaryKey)) {
          categoryItems.missingPrimaryKeyTables.push(tableName);
        }

        if (table.columns.length === 0) {
          categoryItems.emptyTables.push(tableName);
        }

        if (table.foreignKeys.length === 0 && table.references.length === 0) {
          categoryItems.isolatedTables.push(tableName);
        }

        if (isBlank(table.description)) {
          categoryItems.missingTableDescriptions.push(tableName);
        }

        for (const column of table.columns) {
          if (isBlank(column.description)) {
            categoryItems.missingColumnDescriptions.push(`${tableName}.${column.name}`);
          }
        }
      }
    }
  }

  const allCategories = healthCategoryDefinitions
    .map((definition) => buildCategory(definition, categoryItems[definition.key]))
    .filter((category) => category.count > 0);
  const issueCount = allCategories.reduce((sum, category) => sum + category.count, 0);

  return {
    projectId: project.id,
    projectName: project.name,
    issueCount,
    summary: {
      missingPrimaryKeyTables: categoryItems.missingPrimaryKeyTables.length,
      emptyTables: categoryItems.emptyTables.length,
      isolatedTables: categoryItems.isolatedTables.length,
      missingDescriptions: categoryItems.missingTableDescriptions.length + categoryItems.missingColumnDescriptions.length,
    },
    categories: allCategories.slice(0, MAX_VISIBLE_CATEGORIES),
    hiddenCategoryCount: Math.max(0, allCategories.length - MAX_VISIBLE_CATEGORIES),
  };
}

function createEmptyCategoryItems() {
  return {
    missingPrimaryKeyTables: [],
    emptyTables: [],
    isolatedTables: [],
    missingTableDescriptions: [],
    missingColumnDescriptions: [],
  };
}

function buildCategory(definition, items) {
  return {
    key: definition.key,
    label: definition.label,
    description: definition.description,
    count: items.length,
    items: items.slice(0, MAX_VISIBLE_ITEMS),
    hiddenItemCount: Math.max(0, items.length - MAX_VISIBLE_ITEMS),
  };
}

function getTableDisplayName(table) {
  return String(table.displayName || table.name);
}

function isBlank(value) {
  return String(value ?? "").trim().length === 0;
}
