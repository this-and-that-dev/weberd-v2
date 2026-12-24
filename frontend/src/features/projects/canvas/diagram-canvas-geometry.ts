import {
  getFullTableNodeHeight,
  getVisibleTableColumnCount,
  tableColumnRowHeight,
  tableFooterRowHeight,
  tableHeaderHeight,
} from "@/features/projects/diagram-canvas-view.mjs";
import type { CanvasDisplayMode, CanvasRect, DiagramTable } from "@/features/projects/canvas/diagram-canvas-types";

const bothDisplayModeMinimumTableWidth = 340;

export function getRenderedTableHeight(table: DiagramTable) {
  const emptyStateHeight = 44;
  const visibleColumnCount = getVisibleTableColumnCount({
    columnCount: table.columns.length,
    nodeHeight: table.height,
  });

  if (table.columns.length === 0) {
    return tableHeaderHeight + emptyStateHeight;
  }

  return tableHeaderHeight + visibleColumnCount * tableColumnRowHeight + (visibleColumnCount < table.columns.length ? tableFooterRowHeight : 0);
}

export function getFullTableColumnHeight(table: DiagramTable) {
  return getFullTableNodeHeight({ columnCount: table.columns.length });
}

export function getDisplayModeTableNodeWidth(width: number, displayMode: CanvasDisplayMode) {
  if (displayMode !== "both") {
    return width;
  }

  return Math.max(width, bothDisplayModeMinimumTableWidth);
}

export function getDisplayModeMinimumTableNodeWidth(displayMode: CanvasDisplayMode) {
  return displayMode === "both" ? bothDisplayModeMinimumTableWidth : undefined;
}

export function doesRectIntersect(left: CanvasRect, right: CanvasRect) {
  return (
    left.x < right.x + right.width &&
    left.x + left.width > right.x &&
    left.y < right.y + right.height &&
    left.y + left.height > right.y
  );
}

export function getTablesInSelectionBox(
  tablePositions: Record<string, { x: number; y: number; width: number; height: number }>,
  selectionBox: CanvasRect,
) {
  return Object.entries(tablePositions)
    .filter(([, position]) =>
      doesRectIntersect(selectionBox, {
        x: position.x,
        y: position.y,
        width: position.width,
        height: position.height,
      }),
    )
    .map(([tableId]) => tableId);
}

export function getTextNotesInSelectionBox(
  notePositions: Record<string, { x: number; y: number; width: number; height: number }>,
  selectionBox: CanvasRect,
) {
  return Object.entries(notePositions)
    .filter(([, position]) =>
      doesRectIntersect(selectionBox, {
        x: position.x,
        y: position.y,
        width: position.width,
        height: position.height,
      }),
    )
    .map(([textNoteId]) => textNoteId);
}

export function getNextTextNoteSize({
  deltaX,
  deltaY,
  startHeight,
  startWidth,
}: {
  deltaX: number;
  deltaY: number;
  startHeight: number;
  startWidth: number;
}) {
  const minWidth = 120;
  const minHeight = 48;
  const maxWidth = 520;
  const maxHeight = 320;

  return {
    width: Math.min(maxWidth, Math.max(minWidth, startWidth + deltaX)),
    height: Math.min(maxHeight, Math.max(minHeight, startHeight + deltaY)),
  };
}
