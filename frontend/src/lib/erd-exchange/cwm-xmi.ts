import { DbmsType, TableConstraintType } from "@prisma/client";
import { erdExchangeSchema, type ErdExchangeDocument } from "./schema.ts";
import {
  escapeXmlAttr,
  findConstraintWithSameColumnSet,
  normalizeXmlId,
  numberOrNull,
  readXmlAttrs,
  readXmlElements,
  splitXmlRefs,
} from "./xml-utils.ts";

const cwmBusinessNameByPrefix: Record<string, string> = {
  CT: "컨텐츠",
  DS: "전시",
  EV: "이벤트",
  GD: "상품",
  OD: "주문",
  PR: "프로모션",
  PY: "결제",
};

function parseCwmXmiDocument(content: string): ErdExchangeDocument {
  const schemaMatch = content.match(/<CWMRDB:Schema\b([^>]*)>/);
  const schemaName = schemaMatch ? readXmlAttrs(schemaMatch[1]).name : "가져온 CWM XMI";
  const simpleTypes = new Map<string, {
    name: string;
    length: number | null;
    precision: number | null;
    scale: number | null;
  }>();

  for (const match of content.matchAll(/<CWMRDB:SQLSimpleType\b([^/>]*)\/>/g)) {
    const attrs = readXmlAttrs(match[1]);
    const id = attrs["xmi.id"];
    if (id) {
      simpleTypes.set(id, {
        name: normalizeCwmTypeName(attrs.name, id),
        length: numberOrNull(attrs.characterMaximumLength),
        precision: numberOrNull(attrs.numericPrecision),
        scale: numberOrNull(attrs.numericScale),
      });
    }
  }

  const tables: ErdExchangeDocument["tables"] = [];
  const tableByKey = new Map<string, ErdExchangeDocument["tables"][number]>();
  const columnByKey = new Map<string, { tableKey: string; column: ErdExchangeDocument["tables"][number]["columns"][number] }>();
  const columnDescriptionByKey = new Map<string, string>();
  const primaryKeyColumnsByKey = new Map<string, string[]>();
  const foreignKeys: { key: string; tableKey: string; columnKeys: string[]; uniqueKey: string }[] = [];

  for (const descriptionElement of content.matchAll(/<CWM:Description\b((?:"[^"]*"|[^>])*)\/>/g)) {
    const attrs = readXmlAttrs(descriptionElement[1]);
    const modelElement = attrs.modelElement;
    const body = attrs.body?.trim();
    if (modelElement && body) {
      columnDescriptionByKey.set(modelElement, body);
    }
  }

  for (const tableElement of readXmlElements(content, "CWMRDB:Table")) {
    const tableKey = tableElement.attrs["xmi.id"];
    const tableName = tableElement.attrs.name;
    if (!tableKey || !tableName) {
      continue;
    }

    const columns = [...tableElement.body.matchAll(/<CWMRDB:Column\b([^/>]*)\/>/g)].map((match, columnIndex) => {
      const attrs = readXmlAttrs(match[1]);
      const key = attrs["xmi.id"] ?? `${tableKey}_c${columnIndex + 1}`;
      const typeInfo = attrs.type ? simpleTypes.get(attrs.type) : null;
      const typeName = typeInfo?.name ?? attrs.type ?? "unknown";
      const { length, precision, scale } = resolveCwmColumnDimensions(typeName, attrs, typeInfo);
      const column = {
        key,
        name: attrs.name ?? key,
        displayName: null,
        type: typeName,
        length,
        precision,
        scale,
        nullable: attrs.isNullable !== "columnNoNulls",
        defaultValue: null,
        description: columnDescriptionByKey.get(key) ?? null,
        isPrimaryKey: false,
        isUnique: false,
        isIndexed: false,
        sortOrder: columnIndex + 1,
      };

      columnByKey.set(key, {
        tableKey,
        column,
      });

      return column;
    });

    const constraints: ErdExchangeDocument["tables"][number]["constraints"] = [];
    for (const primaryKey of readXmlElements(tableElement.body, "CWMRDB:PrimaryKey")) {
      const key = primaryKey.attrs["xmi.id"];
      if (!key) {
        continue;
      }

      const inlineFeature = primaryKey.attrs.feature ? splitXmlRefs(primaryKey.attrs.feature) : [];
      const childFeatures = [...primaryKey.body.matchAll(/<CWM:StructuralFeature\b([^/>]*)\/>/g)]
        .map((match) => readXmlAttrs(match[1])["xmi.idref"])
        .filter((value): value is string => Boolean(value));
      const columnKeys = inlineFeature.length > 0 ? inlineFeature : childFeatures;

      if (columnKeys.length > 0) {
        constraints.push({
          key,
          type: TableConstraintType.PRIMARY_KEY,
          name: primaryKey.attrs.name?.startsWith("_") ? `PK_${tableName}` : (primaryKey.attrs.name ?? `PK_${tableName}`),
          columnKeys,
        });
        primaryKeyColumnsByKey.set(key, columnKeys);
        columnKeys.forEach((columnKey) => {
          const columnRef = columnByKey.get(columnKey);
          if (columnRef) {
            columnRef.column.isPrimaryKey = true;
          }
        });
      }
    }

    for (const foreignKeyMatch of tableElement.body.matchAll(/<CWMRDB:ForeignKey\b([^/>]*)\/>/g)) {
      const attrs = readXmlAttrs(foreignKeyMatch[1]);
      const key = attrs["xmi.id"];
      if (key && attrs.uniqueKey && attrs.feature) {
        foreignKeys.push({
          key,
          tableKey,
          columnKeys: splitXmlRefs(attrs.feature),
          uniqueKey: attrs.uniqueKey,
        });
      }
    }

    const table = {
      key: tableKey,
      name: tableName,
      displayName: null,
      secondaryName: null,
      description: null,
      positionX: null,
      positionY: null,
      columns,
      constraints,
    };
    tables.push(table);
    tableByKey.set(tableKey, table);
  }

  for (const indexElement of readXmlElements(content, "CWMRDB:SQLIndex")) {
    const tableKey = indexElement.attrs.spannedClass;
    const table = tableKey ? tableByKey.get(tableKey) : null;
    if (!table) {
      continue;
    }

    const columnKeys = [...indexElement.body.matchAll(/<CWMRDB:SQLIndexColumn\b([^/>]*)\/>/g)]
      .map((match) => readXmlAttrs(match[1]).feature)
      .filter((value): value is string => Boolean(value));

    if (columnKeys.length === 0) {
      continue;
    }

    const isUnique = indexElement.attrs.isUnique === "true";
    const sameColumnConstraint = findConstraintWithSameColumnSet(table.constraints, columnKeys);
    if (sameColumnConstraint) {
      if (isUnique && sameColumnConstraint.type === TableConstraintType.PRIMARY_KEY) {
        sameColumnConstraint.columnKeys = columnKeys;
        primaryKeyColumnsByKey.set(sameColumnConstraint.key, columnKeys);
      }
      continue;
    }

    table.constraints.push({
      key: indexElement.attrs["xmi.id"] ?? `${table.key}_idx${table.constraints.length + 1}`,
      type: isUnique ? TableConstraintType.UNIQUE : TableConstraintType.INDEX,
      name: indexElement.attrs.name?.startsWith("unnamed_")
        ? `${isUnique ? "UK" : "IX"}_${table.name}_${table.constraints.length + 1}`
        : (indexElement.attrs.name ?? `${isUnique ? "UK" : "IX"}_${table.name}_${table.constraints.length + 1}`),
      columnKeys,
    });
    columnKeys.forEach((columnKey) => {
      const columnRef = columnByKey.get(columnKey);
      if (columnRef) {
        if (isUnique) {
          columnRef.column.isUnique = true;
        } else {
          columnRef.column.isIndexed = true;
        }
      }
    });
  }

  tables.forEach(applyIdentifierColumnOrder);

  const relationships = resolveCwmForeignKeyRelationships(foreignKeys, primaryKeyColumnsByKey, columnByKey);

  return erdExchangeSchema.parse({
    version: 1,
    source: "cwm-xmi",
    dbms: DbmsType.POSTGRESQL,
    folder: {
      name: schemaName && schemaName !== "Physical" ? schemaName : "Physical",
      description: null,
    },
    diagram: {
      name: schemaName && schemaName !== "Physical" ? schemaName : "Physical",
      description: "CWM XMI에서 가져온 ERD입니다.",
    },
    tables,
    relationships,
  });
}

function normalizeCwmTypeName(name: string | undefined, fallback: string) {
  const normalized = name?.trim();
  return normalized && normalized.length > 0 ? normalized : fallback;
}

function isNumericPrecisionType(typeName: string) {
  const normalized = typeName.trim().toLocaleLowerCase("en-US");
  return normalized === "numeric" || normalized === "decimal" || normalized === "number";
}

// Dataware Modeler 5는 numeric 자릿수를 characterMaximumLength/length에 기록하므로
// 숫자형 또는 precision/scale 속성이 존재하는 컬럼은 length 대신 precision/scale로 정규화한다.
function resolveCwmColumnDimensions(
  typeName: string,
  attrs: Record<string, string>,
  typeInfo: { length: number | null; precision: number | null; scale: number | null } | null | undefined,
) {
  const rawLength = numberOrNull(attrs.length) ?? typeInfo?.length ?? null;
  const rawPrecision = numberOrNull(attrs.precision) ?? typeInfo?.precision ?? null;
  const rawScale = numberOrNull(attrs.scale) ?? typeInfo?.scale ?? null;

  if (isNumericPrecisionType(typeName) || rawPrecision !== null || rawScale !== null) {
    return {
      length: null,
      precision: rawPrecision ?? rawLength,
      scale: rawScale,
    };
  }

  return {
    length: rawLength,
    precision: null,
    scale: null,
  };
}

// Dataware Modeler 5는 복합 PK를 참조할 때 컬럼마다 개별 ForeignKey 태그를 생성해 같은 uniqueKey를 가리킨다.
// (자식 테이블, uniqueKey) 단위로 묶은 뒤 컬럼명 일치 항목을 우선 1:1 매칭하고,
// 이름이 다른 남은 컬럼은 아직 매칭되지 않은 부모 PK 컬럼에 순서대로 연결해 첫 컬럼 쏠림을 방지한다.
function resolveCwmForeignKeyRelationships(
  foreignKeys: { key: string; tableKey: string; columnKeys: string[]; uniqueKey: string }[],
  primaryKeyColumnsByKey: Map<string, string[]>,
  columnByKey: Map<string, { tableKey: string; column: ErdExchangeDocument["tables"][number]["columns"][number] }>,
): ErdExchangeDocument["relationships"] {
  const groupedForeignKeys = new Map<string, {
    tableKey: string;
    uniqueKey: string;
    entries: { key: string; foreignKeyColumnKey: string }[];
  }>();

  for (const foreignKey of foreignKeys) {
    const groupKey = `${foreignKey.tableKey}::${foreignKey.uniqueKey}`;
    const existingGroup = groupedForeignKeys.get(groupKey);
    const entries = foreignKey.columnKeys.map((foreignKeyColumnKey) => ({
      key: foreignKey.key,
      foreignKeyColumnKey,
    }));

    if (existingGroup) {
      existingGroup.entries.push(...entries);
    } else {
      groupedForeignKeys.set(groupKey, {
        tableKey: foreignKey.tableKey,
        uniqueKey: foreignKey.uniqueKey,
        entries,
      });
    }
  }

  const relationships: ErdExchangeDocument["relationships"] = [];

  for (const group of groupedForeignKeys.values()) {
    const referencedColumnKeys = primaryKeyColumnsByKey.get(group.uniqueKey) ?? [];
    if (referencedColumnKeys.length === 0) {
      continue;
    }

    const usedReferencedColumnKeys = new Set<string>();
    const matchedReferencedByEntryIndex = new Map<number, string>();

    // 1단계: 자식 컬럼명과 부모 PK 컬럼명이 대소문자 무시 기준으로 일치하는 항목을 우선 매칭한다.
    group.entries.forEach((entry, entryIndex) => {
      const childColumnName = columnByKey.get(entry.foreignKeyColumnKey)?.column.name.trim().toLocaleLowerCase("en-US");
      if (!childColumnName) {
        return;
      }

      const matchedParentKey = referencedColumnKeys.find((referencedColumnKey) => {
        if (usedReferencedColumnKeys.has(referencedColumnKey)) {
          return false;
        }
        const parentColumnName = columnByKey.get(referencedColumnKey)?.column.name.trim().toLocaleLowerCase("en-US");
        return parentColumnName === childColumnName;
      });

      if (matchedParentKey) {
        usedReferencedColumnKeys.add(matchedParentKey);
        matchedReferencedByEntryIndex.set(entryIndex, matchedParentKey);
      }
    });

    // 2단계: 이름이 다른 남은 FK 컬럼은 미매칭 부모 PK 컬럼에 순서대로 연결하고, 모두 소진된 경우에만 첫 PK 컬럼으로 폴백한다.
    const remainingReferencedColumnKeys = referencedColumnKeys.filter(
      (referencedColumnKey) => !usedReferencedColumnKeys.has(referencedColumnKey),
    );
    let remainingIndex = 0;

    group.entries.forEach((entry, entryIndex) => {
      const referencedColumnKey = matchedReferencedByEntryIndex.get(entryIndex)
        ?? remainingReferencedColumnKeys[remainingIndex++]
        ?? referencedColumnKeys[0];
      const referencedColumn = referencedColumnKey ? columnByKey.get(referencedColumnKey) : null;
      if (!referencedColumn) {
        return;
      }

      relationships.push({
        key: entry.key,
        foreignKeyTableKey: group.tableKey,
        foreignKeyColumnKey: entry.foreignKeyColumnKey,
        referencedTableKey: referencedColumn.tableKey,
        referencedColumnKey,
      });
    });
  }

  return relationships;
}

function applyIdentifierColumnOrder(table: ErdExchangeDocument["tables"][number]) {
  const primaryKey = table.constraints.find((constraint) => constraint.type === TableConstraintType.PRIMARY_KEY);
  if (!primaryKey) {
    return;
  }

  const originalOrder = new Map(table.columns.map((column, index) => [column.key, index]));
  const primaryKeyOrder = new Map(primaryKey.columnKeys.map((columnKey, index) => [columnKey, index]));
  table.columns.sort((left, right) => {
    const leftPrimaryOrder = primaryKeyOrder.get(left.key);
    const rightPrimaryOrder = primaryKeyOrder.get(right.key);

    if (leftPrimaryOrder !== undefined || rightPrimaryOrder !== undefined) {
      if (leftPrimaryOrder === undefined) {
        return 1;
      }

      if (rightPrimaryOrder === undefined) {
        return -1;
      }

      return leftPrimaryOrder - rightPrimaryOrder;
    }

    return (originalOrder.get(left.key) ?? 0) - (originalOrder.get(right.key) ?? 0);
  });
  table.columns.forEach((column, index) => {
    column.sortOrder = index + 1;
  });
}

function splitCwmXmiDocumentByBusinessPrefix(document: ErdExchangeDocument): ErdExchangeDocument[] {
  const groupedTables = new Map<string, ErdExchangeDocument["tables"]>();
  const tableIndexByKey = new Map(document.tables.map((table, index) => [table.key, index]));

  document.tables.forEach((table) => {
    const folderName = getBusinessNameFromTableName(table.name);
    const tables = groupedTables.get(folderName) ?? [];
    tables.push(table);
    groupedTables.set(folderName, tables);
  });

  return [...groupedTables.entries()].sort((left, right) => {
    return getBusinessRootTableIndex(left[1], tableIndexByKey) - getBusinessRootTableIndex(right[1], tableIndexByKey);
  }).map(([folderName, tables]) => {
    const tableKeySet = new Set(tables.map((table) => table.key));
    return erdExchangeSchema.parse({
      ...document,
      folder: {
        name: folderName,
        description: `${document.folder.name} CWM XMI에서 ${folderName} 업무로 분리한 영역입니다.`,
      },
      diagram: {
        name: folderName,
        description: `${document.diagram.name} CWM XMI에서 ${folderName} 업무로 분리한 ERD입니다.`,
      },
      tables,
      relationships: document.relationships.filter(
        (relationship) =>
          tableKeySet.has(relationship.foreignKeyTableKey) &&
          tableKeySet.has(relationship.referencedTableKey),
      ),
    });
  });
}

function getBusinessRootTableIndex(tables: ErdExchangeDocument["tables"], tableIndexByKey: Map<string, number>) {
  const rootTable = tables.find((table) => table.name.split("_").length === 2) ?? tables[0];
  return rootTable ? (tableIndexByKey.get(rootTable.key) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
}

function getBusinessNameFromTableName(tableName: string) {
  const [prefix] = tableName.split("_");
  const normalizedPrefix = prefix?.trim().toLocaleUpperCase("en-US");
  return normalizedPrefix && normalizedPrefix.length > 0
    ? (cwmBusinessNameByPrefix[normalizedPrefix] ?? normalizedPrefix)
    : tableName;
}

export function parseCwmXmiDocuments(content: string): ErdExchangeDocument[] {
  return splitCwmXmiDocumentByBusinessPrefix(parseCwmXmiDocument(content));
}

export function serializeCwmXmiDocument(document: ErdExchangeDocument) {
  const typeIds = new Map<string, string>();
  const typeEntries: {
    id: string;
    name: string;
    length: number | null;
    precision: number | null;
    scale: number | null;
  }[] = [];
  const primaryKeyByTableKey = new Map<string, string>();
  let nextId = 1;

  const allocateId = () => `_${nextId++}`;
  const catalogId = allocateId();
  const schemaId = allocateId();

  const tableIdByKey = new Map(document.tables.map((table) => [table.key, normalizeXmlId(table.key, allocateId)]));
  const columnIdByKey = new Map<string, string>();

  const getTypeSignature = (column: ErdExchangeDocument["tables"][number]["columns"][number]) =>
    `${column.type}:${column.length ?? ""}:${column.precision ?? ""}:${column.scale ?? ""}`;

  document.tables.forEach((table) => {
    table.columns.forEach((column) => {
      columnIdByKey.set(column.key, normalizeXmlId(column.key, allocateId));
      const typeSignature = getTypeSignature(column);
      if (!typeIds.has(typeSignature)) {
        const typeId = normalizeXmlId(`type_${typeIds.size + 1}`, allocateId);
        typeIds.set(typeSignature, typeId);
        typeEntries.push({
          id: typeId,
          name: column.type,
          length: column.length ?? null,
          precision: column.precision ?? null,
          scale: column.scale ?? null,
        });
      }
    });
  });

  const tableXml = document.tables.map((table) => {
    const tableId = tableIdByKey.get(table.key) ?? allocateId();
    const columnXml = table.columns.map((column) => {
      const columnId = columnIdByKey.get(column.key) ?? allocateId();
      const typeId = typeIds.get(getTypeSignature(column)) ?? allocateId();
      const lengthAttr = column.length === null || column.length === undefined ? "" : ` length="${column.length}"`;
      const precisionAttr = column.precision === null || column.precision === undefined ? "" : ` precision="${column.precision}"`;
      const scaleAttr = column.scale === null || column.scale === undefined ? "" : ` scale="${column.scale}"`;
      const nullable = column.nullable ? "columnNullable" : "columnNoNulls";
      return `                                <CWMRDB:Column xmi.id="${escapeXmlAttr(columnId)}" name="${escapeXmlAttr(column.name)}" isNullable="${nullable}" visibility="public"${lengthAttr}${precisionAttr}${scaleAttr} type="${escapeXmlAttr(typeId)}" owner="${escapeXmlAttr(tableId)}"/>`;
    }).join("\n");

    const primaryKeyXml = table.constraints
      .filter((constraint) => constraint.type === TableConstraintType.PRIMARY_KEY)
      .map((constraint) => {
        const constraintId = normalizeXmlId(constraint.key, allocateId);
        primaryKeyByTableKey.set(table.key, constraintId);
        const features = constraint.columnKeys
          .map((columnKey) => columnIdByKey.get(columnKey))
          .filter((columnId): columnId is string => Boolean(columnId))
          .map((columnId) => `                                        <CWM:StructuralFeature xmi.idref="${escapeXmlAttr(columnId)}"/>`)
          .join("\n");

        return `                                <CWMRDB:PrimaryKey xmi.id="${escapeXmlAttr(constraintId)}" name="${escapeXmlAttr(constraint.name)}" visibility="public" namespace="${escapeXmlAttr(tableId)}">\n                                    <CWM:UniqueKey.feature>\n${features}\n                                    </CWM:UniqueKey.feature>\n                                </CWMRDB:PrimaryKey>`;
      }).join("\n");

    const foreignKeyXml = document.relationships
      .filter((relationship) => relationship.foreignKeyTableKey === table.key)
      .map((relationship) => {
        const referencedPrimaryKey = primaryKeyByTableKey.get(relationship.referencedTableKey)
          ?? document.tables.find((candidate) => candidate.key === relationship.referencedTableKey)?.constraints
            .find((constraint) => constraint.type === TableConstraintType.PRIMARY_KEY)?.key;
        const foreignKeyColumnId = columnIdByKey.get(relationship.foreignKeyColumnKey);
        if (!referencedPrimaryKey || !foreignKeyColumnId) {
          return "";
        }

        return `                                <CWMRDB:ForeignKey xmi.id="${escapeXmlAttr(normalizeXmlId(relationship.key, allocateId))}" name="${escapeXmlAttr(relationship.key)}" visibility="public" namespace="${escapeXmlAttr(tableId)}" feature="${escapeXmlAttr(foreignKeyColumnId)}" uniqueKey="${escapeXmlAttr(normalizeXmlId(referencedPrimaryKey, allocateId))}"/>`;
      })
      .filter(Boolean)
      .join("\n");

    const namespaceChildren = [primaryKeyXml, foreignKeyXml].filter(Boolean).join("\n");

    return `                        <CWMRDB:Table xmi.id="${escapeXmlAttr(tableId)}" name="${escapeXmlAttr(table.name)}" isSystem="false" isTemporary="false" visibility="public" namespace="${escapeXmlAttr(schemaId)}">\n                            <CWM:Classifier.feature>\n${columnXml}\n                            </CWM:Classifier.feature>${namespaceChildren ? `\n                            <CWM:Namespace.ownedElement>\n${namespaceChildren}\n                            </CWM:Namespace.ownedElement>` : ""}\n                        </CWMRDB:Table>`;
  }).join("\n");

  const indexXml = document.tables.flatMap((table) => {
    const tableId = tableIdByKey.get(table.key);
    if (!tableId) {
      return [];
    }

    return table.constraints
      .filter((constraint) => constraint.type !== TableConstraintType.PRIMARY_KEY)
      .map((constraint) => {
        const indexId = normalizeXmlId(constraint.key, allocateId);
        const isUnique = constraint.type === TableConstraintType.UNIQUE;
        const columns = constraint.columnKeys
          .map((columnKey, index) => {
            const columnId = columnIdByKey.get(columnKey);
            return columnId
              ? `                                <CWMRDB:SQLIndexColumn xmi.id="${escapeXmlAttr(indexId)}_c${index + 1}" visibility="public" feature="${escapeXmlAttr(columnId)}" index="${escapeXmlAttr(indexId)}"/>`
              : "";
          })
          .filter(Boolean)
          .join("\n");

        return `                        <CWMRDB:SQLIndex xmi.id="${escapeXmlAttr(indexId)}" name="${escapeXmlAttr(constraint.name)}" visibility="public" isUnique="${isUnique ? "true" : "false"}" namespace="${escapeXmlAttr(schemaId)}" spannedClass="${escapeXmlAttr(tableId)}">\n                            <CWM:Index.indexedFeature>\n${columns}\n                            </CWM:Index.indexedFeature>\n                        </CWMRDB:SQLIndex>`;
      });
  }).join("\n");

  const typeXml = typeEntries.map((type) => {
    const lengthAttr = type.length === null ? "" : ` characterMaximumLength="${type.length}"`;
    const precisionAttr = type.precision === null ? "" : ` numericPrecision="${type.precision}"`;
    const scaleAttr = type.scale === null ? "" : ` numericScale="${type.scale}"`;
    return `        <CWMRDB:SQLSimpleType xmi.id="${escapeXmlAttr(type.id)}" name="${escapeXmlAttr(type.name)}" visibility="public"${lengthAttr}${precisionAttr}${scaleAttr}/>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE XMI SYSTEM "cwm.dtd">\n<XMI xmi.version="1.1" xmlns:CWM="org.omg.CWM1.0" xmlns:CWMRDB="org.omg.CWM1.0/Relational">\n    <XMI.header>\n        <XMI.documentation>\n            <XMI.exporter>Web ERD</XMI.exporter>\n            <XMI.exporterVersion>1.0</XMI.exporterVersion>\n        </XMI.documentation>\n        <XMI.metamodel xmi.name="CWM" xmi.version="1.0"/>\n    </XMI.header>\n    <XMI.content>\n        <CWMRDB:Catalog xmi.id="${escapeXmlAttr(catalogId)}" name="Model" visibility="public">\n            <CWM:Namespace.ownedElement>\n                <CWMRDB:Schema xmi.id="${escapeXmlAttr(schemaId)}" name="${escapeXmlAttr(document.folder.name)}" visibility="public" namespace="${escapeXmlAttr(catalogId)}">\n                    <CWM:Namespace.ownedElement>\n${tableXml}${indexXml ? `\n${indexXml}` : ""}\n                    </CWM:Namespace.ownedElement>\n                </CWMRDB:Schema>\n            </CWM:Namespace.ownedElement>\n        </CWMRDB:Catalog>\n${typeXml}\n    </XMI.content>\n</XMI>\n`;
}
