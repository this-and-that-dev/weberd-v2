import type { CanvasDisplayMode, DiagramColumn, DiagramTable } from "@/features/projects/canvas/diagram-canvas-types";

export function formatDiagramColumnType(column: DiagramColumn) {
  const sizeParts = [column.length ?? column.precision, column.scale].filter((value): value is number => value !== null);

  if (sizeParts.length === 0) {
    return column.type;
  }

  return `${column.type}(${sizeParts.join(", ")})`;
}

export function getDiagramColumnConstraintLabel(column: DiagramColumn) {
  if (column.isPrimaryKey) {
    return "PK";
  }

  return null;
}

export function getDiagramTableNameParts(table: DiagramTable, displayMode: CanvasDisplayMode) {
  const logicalName = table.displayName?.trim() || table.name;

  if (displayMode === "physical") {
    return {
      primary: table.name,
      secondary: null,
    };
  }

  if (displayMode === "both") {
    return {
      primary: table.name,
      secondary: logicalName === table.name ? null : logicalName,
    };
  }

  return {
    primary: logicalName,
    secondary: null,
  };
}

export function getDiagramColumnNameParts(column: DiagramColumn, displayMode: CanvasDisplayMode) {
  const logicalName = column.displayName?.trim() || column.name;

  if (displayMode === "physical") {
    return {
      primary: column.name,
      title: column.name,
    };
  }

  if (displayMode === "both") {
    const primary = logicalName === column.name ? column.name : `${column.name} · ${logicalName}`;

    return {
      primary,
      title: primary,
    };
  }

  return {
    primary: logicalName,
    title: logicalName,
  };
}
