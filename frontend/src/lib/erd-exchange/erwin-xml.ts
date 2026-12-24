import { DbmsType, TableConstraintType } from "@prisma/client";
import { erdExchangeSchema, type ErdExchangeDocument } from "./schema.ts";
import {
  escapeXml,
  escapeXmlAttr,
  firstNonEmptyXmlText,
  firstXmlText,
  numberOrNull,
  readIndexedTextList,
  readXmlElements,
} from "./xml-utils.ts";

const erwinBusinessNameByPrefix: Record<string, string> = {
  CT: "컨텐츠",
  DS: "전시",
  EV: "이벤트",
  GD: "상품",
  OD: "주문",
  PR: "프로모션",
  PY: "결제",
};

export function parseErwinXmlDocuments(content: string): ErdExchangeDocument[] {
  const modelName = firstXmlText(content, "ModelProps", "Name") ?? "ERwin 가져오기";
  const entityByKey = new Map<string, ErdExchangeDocument["tables"][number]>();
  const columnByKey = new Map<string, { tableKey: string; column: ErdExchangeDocument["tables"][number]["columns"][number] }>();
  const relationshipEntityRefs = new Map<string, { parentEntityKey: string; childEntityKey: string }>();
  const relationshipColumnRefs = new Map<string, { foreignKeyColumnKey: string; referencedColumnKey: string }>();

  for (const entityElement of readXmlElements(content, "Entity")) {
    const entityKey = entityElement.attrs.id;
    if (!entityKey) {
      continue;
    }

    const entityProps = readXmlElements(entityElement.body, "EntityProps")[0]?.body ?? "";
    const tableName = firstXmlText(entityProps, "Physical_Name") ?? entityElement.attrs.name ?? entityKey;
    const displayName = firstXmlText(entityProps, "Name") ?? entityElement.attrs.name ?? null;
    const description = firstNonEmptyXmlText(entityProps, ["Definition", "Comment", "Note"]);
    const columnOrder = readIndexedTextList(entityProps, "Attribute_Order_List");
    const columnOrderIndex = new Map(columnOrder.map((columnKey, index) => [columnKey, index + 1]));
    const visibleColumnKeys = columnOrder.length > 0 ? new Set(columnOrder) : null;

    const columns = readXmlElements(entityElement.body, "Attribute")
      .filter((attributeElement) => {
        if (!visibleColumnKeys) {
          return true;
        }

        const attributeKey = attributeElement.attrs.id;

        return Boolean(attributeKey && visibleColumnKeys.has(attributeKey));
      })
      .map((attributeElement, index) => {
        const attributeKey = attributeElement.attrs.id ?? `${entityKey}_c${index + 1}`;
        const props = readXmlElements(attributeElement.body, "AttributeProps")[0]?.body ?? "";
        const datatype = firstXmlText(props, "Datatype") ?? firstXmlText(props, "Logical_Datatype") ?? "unknown";
        const parsedType = parseColumnType(datatype);
        const relationshipKey = firstXmlText(props, "Parent_Relationship_Ref");
        const parentColumnKey = firstXmlText(props, "Parent_Attribute_Ref");

        if (relationshipKey && parentColumnKey) {
          relationshipColumnRefs.set(relationshipKey, {
            foreignKeyColumnKey: attributeKey,
            referencedColumnKey: parentColumnKey,
          });
        }

        const column = {
          key: attributeKey,
          name: firstXmlText(props, "Physical_Name") ?? attributeElement.attrs.name ?? attributeKey,
          displayName: firstXmlText(props, "Name") ?? attributeElement.attrs.name ?? null,
          type: parsedType.type,
          length: parsedType.length,
          precision: parsedType.precision,
          scale: parsedType.scale,
          nullable: firstXmlText(props, "Null_Option") !== "1",
          defaultValue: null,
          description: firstNonEmptyXmlText(props, ["Definition", "Comment"]),
          isPrimaryKey: false,
          isUnique: false,
          isIndexed: false,
          sortOrder: columnOrderIndex.get(attributeKey) ?? numberOrNull(firstXmlText(props, "Column_Order") ?? undefined) ?? index + 1,
        };

        columnByKey.set(attributeKey, {
          tableKey: entityKey,
          column,
        });

        return column;
      })
      .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0));

    const constraints = readXmlElements(entityElement.body, "Key_Group")
      .flatMap((keyGroupElement, index) => {
        const props = readXmlElements(keyGroupElement.body, "Key_GroupProps")[0]?.body ?? "";
        const type = firstXmlText(props, "Key_Group_Type");
        if (type !== "PK") {
          return [];
        }

        const columnKeys = readXmlElements(keyGroupElement.body, "Key_Group_Member")
          .map((memberElement) => {
            const memberProps = readXmlElements(memberElement.body, "Key_Group_MemberProps")[0]?.body ?? "";
            return {
              columnKey: firstXmlText(memberProps, "Attribute_Ref"),
              position: numberOrNull(firstXmlText(memberProps, "Key_Group_Position") ?? undefined) ?? 0,
            };
          })
          .filter((member): member is { columnKey: string; position: number } => Boolean(member.columnKey))
          .sort((left, right) => left.position - right.position)
          .map((member) => member.columnKey);

        if (columnKeys.length === 0) {
          return [];
        }

        columnKeys.forEach((columnKey) => {
          const columnRef = columnByKey.get(columnKey);
          if (columnRef) {
            columnRef.column.isPrimaryKey = true;
          }
        });

        return [{
          key: keyGroupElement.attrs.id ?? `${entityKey}_pk_${index + 1}`,
          type: TableConstraintType.PRIMARY_KEY,
          name: firstXmlText(props, "Physical_Name") ?? `PK_${tableName}`,
          columnKeys,
        }];
      });

    entityByKey.set(entityKey, {
      key: entityKey,
      name: tableName,
      displayName,
      secondaryName: null,
      description,
      positionX: null,
      positionY: null,
      columns,
      constraints,
    });
  }

  for (const relationshipElement of readXmlElements(content, "Relationship")) {
    const relationshipKey = relationshipElement.attrs.id;
    const props = readXmlElements(relationshipElement.body, "RelationshipProps")[0]?.body ?? "";
    const parentEntityKey = firstXmlText(props, "Parent_Entity_Ref");
    const childEntityKey = firstXmlText(props, "Child_Entity_Ref");
    if (relationshipKey && parentEntityKey && childEntityKey) {
      relationshipEntityRefs.set(relationshipKey, {
        parentEntityKey,
        childEntityKey,
      });
    }
  }

  const tableKeysByFolder = new Map<string, string[]>();
  const referencedEntityKeys = new Set<string>();

  for (const subjectElement of readXmlElements(content, "Subject_Area")) {
      const props = readXmlElements(subjectElement.body, "Subject_AreaProps")[0]?.body ?? "";
      const subjectName = firstXmlText(props, "Name") ?? subjectElement.attrs.name;
      if (!subjectName || subjectName === "<Main Subject Area>") {
        continue;
      }

      const entityKeys = readIndexedTextList(props, "Referenced_Entities");
      const existingKeys = entityKeys.filter((entityKey) => entityByKey.has(entityKey));
      existingKeys.forEach((entityKey) => referencedEntityKeys.add(entityKey));
      if (existingKeys.length > 0) {
        tableKeysByFolder.set(subjectName, existingKeys);
      }
  }

  for (const [entityKey, table] of entityByKey.entries()) {
    if (referencedEntityKeys.has(entityKey)) {
      continue;
    }

    const folderName = getErwinBusinessNameFromTableName(table.name);
    tableKeysByFolder.set(folderName, [...(tableKeysByFolder.get(folderName) ?? []), entityKey]);
  }

  const subjectDocuments = [...tableKeysByFolder.entries()]
    .flatMap(([subjectName, entityKeys]) => {
      const tables = entityKeys
        .map((entityKey) => entityByKey.get(entityKey))
        .filter((table): table is ErdExchangeDocument["tables"][number] => Boolean(table));
      const tableKeySet = new Set(tables.map((table) => table.key));
      const relationships = [...relationshipEntityRefs.keys()].flatMap((relationshipKey) => {
        const entityRefs = relationshipEntityRefs.get(relationshipKey);
        const columnRefs = relationshipColumnRefs.get(relationshipKey);
        if (!entityRefs || !columnRefs || !tableKeySet.has(entityRefs.parentEntityKey) || !tableKeySet.has(entityRefs.childEntityKey)) {
          return [];
        }

        return [{
          key: relationshipKey,
          foreignKeyTableKey: entityRefs.childEntityKey,
          foreignKeyColumnKey: columnRefs.foreignKeyColumnKey,
          referencedTableKey: entityRefs.parentEntityKey,
          referencedColumnKey: columnRefs.referencedColumnKey,
        }];
      });

      return [erdExchangeSchema.parse({
        version: 1,
        source: "erwin-xml",
        dbms: DbmsType.POSTGRESQL,
        folder: {
          name: subjectName,
          description: `${modelName} 모델의 ${subjectName} 업무 영역입니다.`,
        },
        diagram: {
          name: subjectName,
          description: `${modelName} 모델의 ${subjectName} ERD입니다.`,
        },
        tables,
        relationships,
      })];
    });

  if (subjectDocuments.length > 0) {
    return subjectDocuments;
  }

  return [erdExchangeSchema.parse({
    version: 1,
    source: "erwin-xml",
    dbms: DbmsType.POSTGRESQL,
    folder: {
      name: modelName,
      description: null,
    },
    diagram: {
      name: modelName,
      description: null,
    },
    tables: [...entityByKey.values()],
    relationships: [],
  })];
}

function getErwinBusinessNameFromTableName(tableName: string) {
  const [prefix] = tableName.split("_");
  const normalizedPrefix = prefix?.trim().toLocaleUpperCase("en-US");
  return normalizedPrefix && normalizedPrefix.length > 0
    ? (erwinBusinessNameByPrefix[normalizedPrefix] ?? normalizedPrefix)
    : tableName;
}

function parseColumnType(datatype: string) {
  const normalized = datatype.trim();
  if (!normalized) {
    return {
      type: "unknown",
      length: null,
      precision: null,
      scale: null,
    };
  }

  const match = normalized.match(/^([a-zA-Z ]+)\((\d+)(?:\s*,\s*(\d+))?\)$/);
  if (!match) {
    return {
      type: normalized,
      length: null,
      precision: null,
      scale: null,
    };
  }

  const type = match[1].trim();
  const firstNumber = Number(match[2]);
  const secondNumber = match[3] ? Number(match[3]) : null;
  if (type.toLocaleLowerCase("en-US") === "decimal" || type.toLocaleLowerCase("en-US") === "numeric") {
    return {
      type,
      length: null,
      precision: Number.isFinite(firstNumber) ? firstNumber : null,
      scale: secondNumber !== null && Number.isFinite(secondNumber) ? secondNumber : null,
    };
  }

  return {
    type,
    length: Number.isFinite(firstNumber) ? firstNumber : null,
    precision: null,
    scale: null,
  };
}

function formatErwinDatatype(column: ErdExchangeDocument["tables"][number]["columns"][number]) {
  if (column.precision !== null && column.precision !== undefined) {
    return `${column.type}(${column.precision}${column.scale !== null && column.scale !== undefined ? `,${column.scale}` : ""})`;
  }

  if (column.length !== null && column.length !== undefined) {
    return `${column.type}(${column.length})`;
  }

  return column.type;
}

export function serializeErwinXmlDocument(document: ErdExchangeDocument) {
  const modelName = document.diagram.name || document.folder.name || "Web ERD ERwin Export";
  const tableIdByKey = new Map(document.tables.map((table, tableIndex) => [table.key, `erwin_entity_${tableIndex + 1}`]));
  const columnIdByKey = new Map<string, string>();
  const primaryKeyIdByTableKey = new Map<string, string>();
  const relationshipIdByKey = new Map<string, string>();
  const relationshipByForeignKeyColumn = new Map<string, ErdExchangeDocument["relationships"][number]>();
  const tableFolderByKey = document.folderByTableKey ?? {};
  const getFolderName = (tableKey: string) => tableFolderByKey[tableKey] ?? document.folder.name;
  const tableOrderByKey = new Map(document.tables.map((table, index) => [table.key, index]));
  const relationshipOrderByKey = new Map(document.relationships.map((relationship, index) => [relationship.key, index]));

  document.tables.forEach((table, tableIndex) => {
    table.columns.forEach((column, columnIndex) => {
      columnIdByKey.set(`${table.key}.${column.key}`, `erwin_attr_${tableIndex + 1}_${columnIndex + 1}`);
    });

    const primaryKey = table.constraints.find((constraint) => constraint.type === TableConstraintType.PRIMARY_KEY);
    if (primaryKey) {
      primaryKeyIdByTableKey.set(table.key, `erwin_pk_${tableIndex + 1}`);
    }
  });

  document.relationships.forEach((relationship, index) => {
    const relationshipId = `erwin_rel_${index + 1}`;
    relationshipIdByKey.set(relationship.key, relationshipId);
    relationshipByForeignKeyColumn.set(`${relationship.foreignKeyTableKey}.${relationship.foreignKeyColumnKey}`, relationship);
  });

  const entityXml = document.tables.map((table, tableIndex) => {
    const entityId = tableIdByKey.get(table.key) ?? `erwin_entity_${tableIndex + 1}`;
    const sortedColumns = [...table.columns].sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0));
    const attributeOrderXml = sortedColumns.map((column, columnIndex) => {
      const columnId = columnIdByKey.get(`${table.key}.${column.key}`) ?? `erwin_attr_${tableIndex + 1}_${columnIndex + 1}`;
      return `                    <Attribute_Order_List index="${columnIndex}">${escapeXml(columnId)}</Attribute_Order_List>`;
    }).join("\n");

    const attributeXml = sortedColumns.map((column, columnIndex) => {
      const columnId = columnIdByKey.get(`${table.key}.${column.key}`) ?? `erwin_attr_${tableIndex + 1}_${columnIndex + 1}`;
      const relationship = relationshipByForeignKeyColumn.get(`${table.key}.${column.key}`);
      const relationshipId = relationship ? relationshipIdByKey.get(relationship.key) : null;
      const parentColumnId = relationship
        ? columnIdByKey.get(`${relationship.referencedTableKey}.${relationship.referencedColumnKey}`)
        : null;
      const parentXml = relationshipId && parentColumnId
        ? `\n                            <Parent_Relationship_Ref>${escapeXml(relationshipId)}</Parent_Relationship_Ref>\n                            <Parent_Attribute_Ref>${escapeXml(parentColumnId)}</Parent_Attribute_Ref>`
        : "";

      return `                    <Attribute id="${escapeXmlAttr(columnId)}" name="${escapeXmlAttr(column.displayName ?? column.name)}">\n                        <AttributeProps>\n                            <Name>${escapeXml(column.displayName ?? column.name)}</Name>\n                            <Physical_Name>${escapeXml(column.name)}</Physical_Name>\n                            <Definition>${escapeXml(column.description ?? "")}</Definition>\n                            <Comment>${escapeXml(column.description ?? "")}</Comment>\n                            <Datatype>${escapeXml(formatErwinDatatype(column))}</Datatype>\n                            <Logical_Datatype>${escapeXml(formatErwinDatatype(column).toUpperCase())}</Logical_Datatype>\n                            <Null_Option>${column.nullable ? "0" : "1"}</Null_Option>${parentXml}\n                            <Attribute_Order>${columnIndex + 1}</Attribute_Order>\n                            <Column_Order>${columnIndex + 1}</Column_Order>\n                        </AttributeProps>\n                    </Attribute>`;
    }).join("\n");

    const keyGroupXml = table.constraints
      .filter((constraint) => constraint.type === TableConstraintType.PRIMARY_KEY)
      .map((constraint, constraintIndex) => {
        const keyGroupId = primaryKeyIdByTableKey.get(table.key) ?? `erwin_pk_${tableIndex + 1}_${constraintIndex + 1}`;
        const memberXml = constraint.columnKeys.map((columnKey, columnIndex) => {
          const column = table.columns.find((item) => item.key === columnKey);
          const columnId = columnIdByKey.get(`${table.key}.${columnKey}`) ?? columnKey;
          return `                            <Key_Group_Member id="${escapeXmlAttr(`${keyGroupId}_member_${columnIndex + 1}`)}" name="${escapeXmlAttr(column?.displayName ?? column?.name ?? columnKey)}">\n                                <Key_Group_MemberProps>\n                                    <Name>${escapeXml(column?.displayName ?? column?.name ?? columnKey)}</Name>\n                                    <Physical_Name>${escapeXml(column?.name ?? columnKey)}</Physical_Name>\n                                    <Attribute_Ref>${escapeXml(columnId)}</Attribute_Ref>\n                                    <Key_Group_Position>${columnIndex + 1}</Key_Group_Position>\n                                </Key_Group_MemberProps>\n                            </Key_Group_Member>`;
        }).join("\n");

        return `                    <Key_Group id="${escapeXmlAttr(keyGroupId)}" name="${escapeXmlAttr(constraint.name)}">\n                        <Key_GroupProps>\n                            <Name>${escapeXml(constraint.name)}</Name>\n                            <Physical_Name>${escapeXml(constraint.name)}</Physical_Name>\n                            <Key_Group_Type>PK</Key_Group_Type>\n                        </Key_GroupProps>\n                        <Key_Group_Member_Groups>\n${memberXml}\n                        </Key_Group_Member_Groups>\n                    </Key_Group>`;
      }).join("\n");

    return `            <Entity id="${escapeXmlAttr(entityId)}" name="${escapeXmlAttr(table.displayName ?? table.name)}">\n                <EntityProps>\n                    <Name>${escapeXml(table.displayName ?? table.name)}</Name>\n                    <Physical_Name>${escapeXml(table.name)}</Physical_Name>\n                    <Definition>${escapeXml(table.description ?? "")}</Definition>\n                    <Comment>${escapeXml(table.description ?? "")}</Comment>\n                    <Attribute_Order_List_Array>\n${attributeOrderXml}\n                    </Attribute_Order_List_Array>\n                </EntityProps>\n                <Attribute_Groups>\n${attributeXml}\n                </Attribute_Groups>${keyGroupXml ? `\n                <Key_Group_Groups>\n${keyGroupXml}\n                </Key_Group_Groups>` : ""}\n            </Entity>`;
  }).join("\n");

  const relationshipXml = document.relationships.map((relationship, index) => {
    const relationshipId = relationshipIdByKey.get(relationship.key) ?? `erwin_rel_${index + 1}`;
    const parentEntityId = tableIdByKey.get(relationship.referencedTableKey) ?? relationship.referencedTableKey;
    const childEntityId = tableIdByKey.get(relationship.foreignKeyTableKey) ?? relationship.foreignKeyTableKey;

    return `            <Relationship id="${escapeXmlAttr(relationshipId)}" name="">\n                <RelationshipProps>\n                    <Name></Name>\n                    <Relationship_No_Nulls>100</Relationship_No_Nulls>\n                    <Parent_Entity_Ref>${escapeXml(parentEntityId)}</Parent_Entity_Ref>\n                    <Child_Entity_Ref>${escapeXml(childEntityId)}</Child_Entity_Ref>\n                </RelationshipProps>\n            </Relationship>`;
  }).join("\n");

  const subjectAreas = new Map<string, {
    tableKeys: Set<string>;
    relationshipKeys: Set<string>;
  }>();
  document.tables.forEach((table) => {
    const folderName = getFolderName(table.key);
    const subject = subjectAreas.get(folderName) ?? {
      relationshipKeys: new Set<string>(),
      tableKeys: new Set<string>(),
    };
    subject.tableKeys.add(table.key);
    subjectAreas.set(folderName, subject);
  });

  document.relationships.forEach((relationship) => {
    const sourceFolder = getFolderName(relationship.foreignKeyTableKey);
    const targetFolder = getFolderName(relationship.referencedTableKey);
    if (sourceFolder !== targetFolder) {
      return;
    }

    const subject = subjectAreas.get(sourceFolder);
    if (subject) {
      subject.relationshipKeys.add(relationship.key);
    }
  });

  const subjectAreaXml = Array.from(subjectAreas.entries())
    .map(([folderName, subject], index) => {
      const referencedEntitiesXml = [...subject.tableKeys]
        .map((tableKey) => {
          const entityId = tableIdByKey.get(tableKey) ?? tableKey;
          const entityIndex = tableOrderByKey.get(tableKey) ?? 0;
          return `                    <Referenced_Entities index="${entityIndex}">${escapeXml(entityId)}</Referenced_Entities>`;
        })
        .join("\n");

      const referencedRelationshipsXml = [...subject.relationshipKeys]
        .map((relationshipKey) => {
          const relationshipIndex = relationshipOrderByKey.get(relationshipKey) ?? 0;
          const relationshipId = relationshipIdByKey.get(relationshipKey) ?? relationshipKey;
          return `                    <Referenced_Relationships index="${relationshipIndex}">${escapeXml(relationshipId)}</Referenced_Relationships>`;
        })
        .join("\n");

      return `        <Subject_Area id="erwin_subject_${index + 2}" name="${escapeXmlAttr(folderName)}">
            <Subject_AreaProps>
                <Name>${escapeXml(folderName)}</Name>
                <Referenced_Entities_Array>
${referencedEntitiesXml}
                </Referenced_Entities_Array>
                <Referenced_Relationships_Array>
${referencedRelationshipsXml}
                </Referenced_Relationships_Array>
            </Subject_AreaProps>
        </Subject_Area>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<ERWin>\n    <ModelProps>\n        <Name>${escapeXml(modelName)}</Name>\n    </ModelProps>\n    <Entity_Groups>\n${entityXml}\n    </Entity_Groups>\n    <Relationship_Groups>\n${relationshipXml}\n    </Relationship_Groups>\n    <Subject_Area_Groups>\n        <Subject_Area id="erwin_subject_main" name="&lt;Main Subject Area&gt;">\n            <Subject_AreaProps>\n                <Name>&lt;Main Subject Area&gt;</Name>\n                <Is_Main_Subject_Area>true</Is_Main_Subject_Area>\n            </Subject_AreaProps>\n        </Subject_Area>\n${subjectAreaXml}\n    </Subject_Area_Groups>\n</ERWin>\n`;
}
