import { DbmsType } from "@prisma/client";
import { isColumnTypeAllowed, type ProjectDbmsType } from "../dbms/column-types.ts";
import type { ErdExchangeDocument, ErdExchangeFormat, ErdImportPreview, ErdImportSelection } from "./schema.ts";

const defaultStringColumnTypeByDbms: Record<ProjectDbmsType, string> = {
  POSTGRESQL: "varchar",
  MYSQL: "VARCHAR",
  MARIADB: "VARCHAR",
  ORACLE: "VARCHAR2",
  CLICKHOUSE: "String",
};

export function buildErdImportPreview(
  documents: ErdExchangeDocument[],
  options: {
    fileName: string;
    format: ErdExchangeFormat;
    projectDbms: DbmsType;
  },
): ErdImportPreview {
  const previewDocuments = documents.map((document, documentIndex) => summarizeImportDocument(document, documentIndex));
  const dbms = documents[0]?.dbms ?? options.projectDbms;
  const warnings = documents.some((document) => document.dbms !== options.projectDbms)
    ? [`파일 DBMS(${dbms})가 프로젝트 DBMS(${options.projectDbms})와 다릅니다.`]
    : [];
  const issues = documents.flatMap((document, documentIndex) => findDuplicateColumnIssues(document, documentIndex));

  return {
    fileName: options.fileName,
    format: options.format,
    dbms,
    documentCount: documents.length,
    totals: previewDocuments.reduce(
      (totals, document) => ({
        tables: totals.tables + document.tables,
        columns: totals.columns + document.columns,
        constraints: totals.constraints + document.constraints,
        relationships: totals.relationships + document.relationships,
      }),
      {
        tables: 0,
        columns: 0,
        constraints: 0,
        relationships: 0,
      },
    ),
    documents: previewDocuments,
    issues,
    blockingIssueCount: issues.filter((issue) => issue.severity === "blocking").length,
    warningCount: warnings.length,
    warnings,
  };
}

export function normalizeImportDocumentsForProjectDbms(
  documents: ErdExchangeDocument[],
  projectDbms: DbmsType | ProjectDbmsType,
): ErdExchangeDocument[] {
  const dbmsType = projectDbms as ProjectDbmsType;

  return documents.map((document) => ({
    ...document,
    tables: document.tables.map((table) => ({
      ...table,
      columns: table.columns.map((column) => ({
        ...column,
        type: normalizeImportColumnType(column.type, dbmsType),
      })),
    })),
  }));
}

export function normalizeImportColumnType(type: string, projectDbms: ProjectDbmsType) {
  const trimmedType = type.trim();
  const normalizedTypeName = normalizeImportedTypeName(trimmedType);

  if (isImportedStringAlias(normalizedTypeName)) {
    return defaultStringColumnTypeByDbms[projectDbms];
  }

  if (trimmedType && isColumnTypeAllowed(projectDbms, trimmedType)) {
    return trimmedType;
  }

  if (normalizedTypeName && isColumnTypeAllowed(projectDbms, normalizedTypeName)) {
    return normalizedTypeName;
  }

  return defaultStringColumnTypeByDbms[projectDbms];
}

export function applyErdImportSelection(
  documents: ErdExchangeDocument[],
  selection: ErdImportSelection | null | undefined,
): ErdExchangeDocument[] {
  if (!selection) {
    return documents;
  }

  const selectionByDocumentIndex = new Map(selection.documents.map((documentSelection) => [
    documentSelection.documentIndex,
    documentSelection.tableKeys,
  ]));

  return documents.flatMap((document, documentIndex) => {
    const selectedTableKeys = selectionByDocumentIndex.get(documentIndex);
    if (!selectedTableKeys || selectedTableKeys.length === 0) {
      return [];
    }

    const tableKeys = new Set(document.tables.map((table) => table.key));
    const unknownTableKey = selectedTableKeys.find((tableKey) => !tableKeys.has(tableKey));
    if (unknownTableKey) {
      throw new Error("가져오기 선택 범위에 존재하지 않는 테이블이 포함되어 있습니다.");
    }

    const selectedTableKeySet = new Set(selectedTableKeys);
    const selectedTables = document.tables.filter((table) => selectedTableKeySet.has(table.key));
    const selectedRelationships = document.relationships.filter(
      (relationship) =>
        selectedTableKeySet.has(relationship.foreignKeyTableKey) &&
        selectedTableKeySet.has(relationship.referencedTableKey),
    );

    return [{
      ...document,
      relationships: selectedRelationships,
      tables: selectedTables,
    }];
  });
}

export function getImportBlockingIssueCountForSelection(
  documents: ErdExchangeDocument[],
  selection: ErdImportSelection | null | undefined,
) {
  const selectedDocuments = applyErdImportSelection(documents, selection);

  return selectedDocuments
    .flatMap((document, documentIndex) => findDuplicateColumnIssues(document, documentIndex))
    .filter((issue) => issue.severity === "blocking").length;
}

export function getImportPreviewBlockingIssueCountForSelection(
  preview: ErdImportPreview,
  selection: ErdImportSelection | null | undefined,
) {
  if (!selection) {
    return preview.blockingIssueCount;
  }

  const selectedTableKeysByDocumentIndex = new Map(selection.documents.map((documentSelection) => [
    documentSelection.documentIndex,
    new Set(documentSelection.tableKeys),
  ]));

  return preview.issues.filter((issue) => {
    const selectedTableKeys = selectedTableKeysByDocumentIndex.get(issue.documentIndex);

    return selectedTableKeys?.has(issue.tableKey) ?? false;
  }).length;
}

function summarizeImportDocument(document: ErdExchangeDocument, documentIndex: number): ErdImportPreview["documents"][number] {
  return {
    documentIndex,
    folderName: document.folder.name,
    diagramName: document.diagram.name,
    tables: document.tables.length,
    columns: document.tables.reduce((total, table) => total + table.columns.length, 0),
    constraints: document.tables.reduce((total, table) => total + table.constraints.length, 0),
    relationships: document.relationships.length,
    tableItems: document.tables.map((table) => ({
      key: table.key,
      name: table.name,
      displayName: table.displayName ?? null,
      columnCount: table.columns.length,
      constraintCount: table.constraints.length,
      relationshipCount: document.relationships.filter(
        (relationship) =>
          relationship.foreignKeyTableKey === table.key ||
          relationship.referencedTableKey === table.key,
      ).length,
    })),
  };
}

function findDuplicateColumnIssues(document: ErdExchangeDocument, documentIndex: number): ErdImportPreview["issues"] {
  return document.tables.flatMap((table) => {
    const columnsByName = new Map<string, {
      sortOrder: number;
      name: string;
      displayName: string | null;
      type: string;
    }[]>();

    table.columns.forEach((column, index) => {
      const normalizedName = normalizeColumnName(column.name);
      const columns = columnsByName.get(normalizedName) ?? [];
      columns.push({
        sortOrder: column.sortOrder ?? index + 1,
        name: column.name,
        displayName: column.displayName ?? null,
        type: column.type,
      });
      columnsByName.set(normalizedName, columns);
    });

    return Array.from(columnsByName.entries())
      .filter(([, occurrences]) => occurrences.length > 1)
      .map(([normalizedColumnName, occurrences]) => ({
        type: "duplicate-column" as const,
        severity: "blocking" as const,
        documentIndex,
        folderName: document.folder.name,
        diagramName: document.diagram.name,
        tableKey: table.key,
        tableName: table.name,
        tableDisplayName: table.displayName ?? null,
        columnName: occurrences[0]?.name ?? normalizedColumnName,
        normalizedColumnName,
        action: "컬럼명 분리",
        occurrences,
      }));
  });
}

function normalizeColumnName(name: string) {
  return name.trim().toLowerCase();
}

function normalizeImportedTypeName(type: string) {
  const baseType = type.trim().replace(/\s*\(.+\)\s*$/, "");

  return baseType;
}

function isImportedStringAlias(type: string) {
  return type.toLocaleLowerCase("en-US").replace(/\s+/g, " ") === "character varying";
}
