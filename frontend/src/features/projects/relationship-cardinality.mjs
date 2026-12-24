export const relationshipTypes = ["MANY_TO_ONE", "MANY_TO_MANY", "ONE_TO_ONE"];

export function getRelationshipCardinalityLabel(type = "MANY_TO_ONE") {
  if (type === "MANY_TO_MANY") {
    return "N:M";
  }

  if (type === "ONE_TO_ONE") {
    return "1:1";
  }

  return "1:N";
}

export function getRelationshipLineMarkers(type = "MANY_TO_ONE") {
  if (type === "MANY_TO_MANY") {
    return { start: "many", end: "many" };
  }

  if (type === "ONE_TO_ONE") {
    return { start: "one", end: "one" };
  }

  return { start: "many", end: "one" };
}

export function getRelationshipIconPattern(type = "MANY_TO_ONE") {
  if (type === "MANY_TO_MANY") {
    return { left: "many", right: "many" };
  }

  if (type === "ONE_TO_ONE") {
    return { left: "one", right: "one" };
  }

  return { left: "one", right: "many" };
}

export function singularizeTableName(name) {
  if (name.endsWith("ies")) {
    return `${name.slice(0, -3)}y`;
  }

  if (name.endsWith("s")) {
    return name.slice(0, -1);
  }

  return name;
}

export function buildJoinTablePlan({
  sourceTableName,
  targetTableName,
  sourceTablePosition,
  targetTablePosition,
}) {
  const sourceBase = singularizeTableName(sourceTableName);
  const targetBase = singularizeTableName(targetTableName);

  return {
    tableName: `${sourceBase}_${targetBase}s`,
    sourceColumnName: `${sourceBase}_id`,
    targetColumnName: `${targetBase}_id`,
    positionX: Math.round((sourceTablePosition.x + targetTablePosition.x) / 2),
    positionY: Math.round(Math.max(sourceTablePosition.y, targetTablePosition.y) + 192),
  };
}

export function buildOneToManyRelationshipDraft({ parentTable, childTable }) {
  const parentColumn = parentTable.columns.find((column) => column.isPrimaryKey) ?? parentTable.columns[0] ?? null;
  const parentBase = singularizeTableName(parentTable.name);
  const suggestedForeignKeyName = `${parentBase}_id`;
  const parentColumnName = parentColumn?.name.toLowerCase() ?? "";
  const parentColumnNameIsGeneric = parentColumnName === "id";
  const childColumn =
    childTable.columns.find(
      (column) =>
        parentColumn &&
        column.name.toLowerCase() === parentColumnName &&
        (!column.isPrimaryKey || !parentColumnNameIsGeneric),
    ) ??
    childTable.columns.find((column) => column.name.toLowerCase() === suggestedForeignKeyName.toLowerCase()) ??
    childTable.columns.find(
      (column) =>
        parentColumn &&
        !column.isPrimaryKey &&
        column.type.toLowerCase() === parentColumn.type.toLowerCase() &&
        column.name.toLowerCase().endsWith("_id"),
    ) ??
    null;

  return {
    foreignKeyTableId: childTable.id,
    referencedTableId: parentTable.id,
    referencedColumnId: parentColumn?.id ?? null,
    foreignKeyColumnId: childColumn?.id ?? null,
    shouldCreateForeignKey: !childColumn,
    suggestedForeignKeyName,
    suggestedForeignKeyType: parentColumn?.type ?? "BIGINT",
  };
}
