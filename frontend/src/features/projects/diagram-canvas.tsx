"use client";

import { Asterisk, ChevronDown, KeyRound, Map as MapIcon, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast-provider";
import {
  formatDiagramColumnType,
  getDiagramColumnConstraintLabel,
  getDiagramColumnNameParts,
  getDiagramTableNameParts,
} from "@/features/projects/canvas/diagram-canvas-format";
import {
  getDisplayModeMinimumTableNodeWidth,
  getDisplayModeTableNodeWidth,
  getFullTableColumnHeight,
  getNextTextNoteSize,
  getRenderedTableHeight,
  getTablesInSelectionBox,
  getTextNotesInSelectionBox,
} from "@/features/projects/canvas/diagram-canvas-geometry";
import type { RelationshipRouteWaypoints } from "@/features/projects/canvas/orthogonal-relationship-route";
import type {
  CanvasDisplayMode,
  CanvasRect,
  DiagramData,
  DiagramLayoutSnapshot,
  DiagramRelationship,
  DiagramTable,
  DiagramTextNote,
  PendingRelationshipStart,
  RelationshipType,
} from "@/features/projects/canvas/diagram-canvas-types";
import { CreateTableMenu } from "@/features/projects/project-folder-tree";
import {
  getCanvasScrollForMiniMapPoint,
  getMaximumTableNodeHeight,
  getMinimumTableNodeHeight,
  getOrthogonalRelationshipRoute,
  getMiniMapBounds,
  getMiniMapContentBounds,
  getMiniMapViewportRect,
  getNextMiniMapSize,
  getNextRelationshipRouteOffsetForSegmentDrag,
  getNextTableNodeSize,
  getVisibleTableColumnCount,
  relationshipCanvasMinCoord,
  tableNodeHeight,
  tableNodeWidth,
  getRelationshipRouteHandleSegments,
} from "@/features/projects/diagram-canvas-view.mjs";
import {
  buildOneToManyRelationshipDraft,
  getRelationshipCardinalityLabel,
  getRelationshipLineMarkers,
} from "@/features/projects/relationship-cardinality.mjs";
import type {
  PendingRelationshipRouteChange,
  PendingTableLayoutChange,
  PendingTextNoteLayoutChange,
} from "@/features/projects/canvas-pending-changes";
import { shouldClearProjectTableSelectionForCanvasSelection } from "@/features/projects/project-selection.js";
import { logProjectTableDetailDebug } from "@/features/projects/project-table-detail-debug";
import {
  getSelectedTableIdsForKeyboardDelete,
  isEditableShortcutTarget,
  shouldDeleteSelectedRelationshipFromKeyboard,
  shouldDeleteSelectedTableFromKeyboard,
} from "@/features/projects/table-delete-shortcut.mjs";

type FormAction = (formData: FormData) => void | Promise<unknown>;
type MutationAction = (formData: FormData) => void | Promise<unknown>;
type DuplicateTableResult = {
  duplicatedTable?: DiagramTable;
  duplicatedTableId?: string;
};
type DuplicateTableAction = (formData: FormData) => void | Promise<void | DuplicateTableResult>;
type DuplicatedTableState = {
  diagramId: string | null;
  tables: DiagramTable[];
};
type CreateTableResult = {
  createdTableId?: string;
};
export type { DiagramLayoutSnapshot } from "@/features/projects/canvas/diagram-canvas-types";

type MiniMapScrollMetrics = {
  clientHeight: number;
  clientWidth: number;
  scrollHeight: number;
  scrollLeft: number;
  scrollTop: number;
  scrollWidth: number;
};

type MiniMapSize = {
  height: number;
  width: number;
};

type DiagramCanvasProps = {
  canEdit: boolean;
  canResizeTables?: boolean;
  canvasPanActive?: boolean;
  canvasViewportElement?: HTMLDivElement | null;
  diagram: DiagramData | null;
  displayMode?: CanvasDisplayMode;
  folderId: string;
  projectId: string;
  scale?: number;
  selectedTableId?: string;
  selectedRelationshipId?: string;
  onSelectCanvas?: () => void;
  onSelectRelationship?: (relationshipId: string) => void;
  onSelectTable?: (
    tableId: string,
    details?: { columnId?: string; relationshipId?: string; tab?: "table" | "columns" | "relationships" },
  ) => void;
  onSelectedTableIdsChange?: (tableIds: string[]) => void;
  tableSelectionRevision?: number;
  onCanvasViewportScroll?: () => void;
  onLayoutChange?: (before: DiagramLayoutSnapshot, after: DiagramLayoutSnapshot) => void;
  onStageTableLayoutChanges?: (updates: Array<{ tableId: string } & PendingTableLayoutChange>) => void;
  onStageTextNoteLayoutChange?: (textNoteId: string, layout: PendingTextNoteLayoutChange) => void;
  onStageTextNoteContentChange?: (textNoteId: string, content: string, fontSize: number) => void;
  onStageCreateTextNote?: (point: { x: number; y: number }) => void;
  onStageDeleteTextNote?: (textNoteId: string) => void;
  onStageRelationshipRouteChange?: (relationshipId: string, offset: PendingRelationshipRouteChange) => void;
  onStageCreateRelationship?: (formData: FormData) => void;
  onStageDeleteRelationship?: (relationshipId: string) => void;
  onStageCreateTable?: (formData: FormData) => void;
  onStageDuplicateTable?: (sourceTableId: string) => string | null;
  onStageDeleteTables?: (tableIds: string[]) => void;
  relationshipToolActive?: boolean;
  textToolActive?: boolean;
  relationshipType?: RelationshipType;
  pendingRelationshipStart?: PendingRelationshipStart;
  onCancelRelationship?: () => void;
  onCompleteRelationship?: () => void;
  onReloadDiagram?: () => void | Promise<void>;
  onRelationshipPendingChange?: (pending: boolean) => void;
  onSetPendingRelationshipStart?: (start: PendingRelationshipStart) => void;
  createTableAction: FormAction;
  createTextNoteAction: MutationAction;
  duplicateTableAction: DuplicateTableAction;
  createRelationshipAction: FormAction;
  deleteTableAction: MutationAction;
  deleteTextNoteAction: MutationAction;
  deleteRelationshipAction: FormAction;
  updateRelationshipRouteAction: FormAction;
  updateTablePositionAction: FormAction;
  updateTablePositionsAction: FormAction;
  updateTextNoteAction: MutationAction;
};

type DragState = {
  tableId: string;
  startClientX: number;
  startClientY: number;
  startTablePositions: Record<string, { x: number; y: number }>;
  moved: boolean;
};

type TextNoteDragState = {
  textNoteId: string;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  moved: boolean;
};

type TextNoteResizeState = {
  textNoteId: string;
  startClientX: number;
  startClientY: number;
  startHeight: number;
  startWidth: number;
};

type ResizeState = {
  tableId: string;
  startClientX: number;
  startClientY: number;
  startHeight: number;
  startWidth: number;
};

type SelectionBoxState = {
  currentX: number;
  currentY: number;
  pointerId: number;
  startX: number;
  startY: number;
};

type RelationshipRouteOffset = {
  sourceY: number;
  targetX: number;
  targetY: number;
  targetCornerY: number;
  waypoints?: RelationshipRouteWaypoints | null;
  x: number;
  y: number;
};

const relationshipRouteCanvasBounds = {
  minX: relationshipCanvasMinCoord,
  minY: relationshipCanvasMinCoord,
};

type RelationshipRouteOffsetKey = Exclude<keyof RelationshipRouteOffset, "waypoints">;
const relationshipRouteOffsetKeySet = new Set<RelationshipRouteOffsetKey>([
  "sourceY",
  "targetX",
  "targetY",
  "targetCornerY",
  "x",
  "y",
]);

type RelationshipRouteNodePosition = {
  height?: number;
  width?: number;
  x: number;
  y: number;
};

type RelationshipRouteDragState = {
  dragAxis: "x" | "y";
  dragOffsetKey: RelationshipRouteOffsetKey;
  dragOffsetKeys: RelationshipRouteOffsetKey[];
  moved: boolean;
  orientation: "horizontal" | "vertical";
  pointerId: number;
  relationshipId: string;
  segmentId: string;
  source: RelationshipRouteNodePosition;
  startClientX: number;
  startClientY: number;
  startSegmentCoordinate: number;
  startSourceY: number;
  startTargetX: number;
  startTargetY: number;
  startTargetCornerY: number;
  startOffsetX: number;
  startOffsetY: number;
  startWaypoints: RelationshipRouteWaypoints | null;
  target: RelationshipRouteNodePosition;
};

type RelationshipDialogState = {
  type: RelationshipType;
  firstTable: DiagramTable;
  secondTable: DiagramTable;
} | null;

export function DiagramCanvas({
  canEdit,
  canResizeTables = canEdit,
  canvasPanActive = false,
  canvasViewportElement,
  diagram,
  displayMode = "both",
  folderId,
  projectId,
  scale = 1,
  selectedTableId,
  selectedRelationshipId,
  onSelectCanvas,
  onSelectRelationship,
  onSelectTable,
  onSelectedTableIdsChange,
  tableSelectionRevision = 0,
  onCanvasViewportScroll,
  onLayoutChange,
  onStageTableLayoutChanges,
  onStageTextNoteLayoutChange,
  onStageTextNoteContentChange,
  onStageCreateTextNote,
  onStageDeleteTextNote,
  onStageRelationshipRouteChange,
  onStageCreateRelationship,
  onStageDeleteRelationship,
  onStageCreateTable,
  onStageDuplicateTable,
  onStageDeleteTables,
  relationshipToolActive = false,
  textToolActive = false,
  relationshipType = "MANY_TO_ONE",
  pendingRelationshipStart = null,
  onCancelRelationship,
  onCompleteRelationship,
  onSetPendingRelationshipStart,
}: DiagramCanvasProps) {
  const { showToast } = useToast();
  const router = useRouter();
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef<DragState | null>(null);
  const textNoteDragState = useRef<TextNoteDragState | null>(null);
  const textNoteResizeState = useRef<TextNoteResizeState | null>(null);
  const resizeState = useRef<ResizeState | null>(null);
  const relationshipRouteDragState = useRef<RelationshipRouteDragState | null>(null);
  const relationshipRouteDragCleanupRef = useRef<(() => void) | null>(null);
  const selectionBoxState = useRef<SelectionBoxState | null>(null);
  const copiedTableIdRef = useRef<string | null>(null);
  const duplicatingTableIdRef = useRef<string | null>(null);
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [textNotePositions, setTextNotePositions] = useState<Record<string, { x: number; y: number }>>({});
  const [textNoteSizes, setTextNoteSizes] = useState<Record<string, { width: number; height: number }>>({});
  const [sizes, setSizes] = useState<Record<string, { width: number; height: number }>>({});
  const [focusedTableSelection, setFocusedTableSelection] = useState<{
    ids: Set<string>;
    revision: number;
  }>(() => ({ ids: new Set(), revision: 0 }));
  const tableSelectionRevisionRef = useRef(tableSelectionRevision);
  useEffect(() => {
    tableSelectionRevisionRef.current = tableSelectionRevision;
  }, [tableSelectionRevision]);
  // 좌측 메뉴·검색에서 tableSelectionRevision이 증가하면 이전 캔버스 다중 선택을 즉시 무효화한다.
  const focusedTableIds = useMemo(
    () => (focusedTableSelection.revision === tableSelectionRevision ? focusedTableSelection.ids : new Set<string>()),
    [focusedTableSelection, tableSelectionRevision],
  );
  const setFocusedTableIds = useCallback((next: Set<string> | ((previous: Set<string>) => Set<string>)) => {
    const activeRevision = tableSelectionRevisionRef.current;
    setFocusedTableSelection((current) => {
      const baseIds = current.revision === activeRevision ? current.ids : new Set<string>();
      const nextIds = typeof next === "function" ? next(baseIds) : next;
      return { ids: nextIds, revision: activeRevision };
    });
  }, []);
  const [selectedTextNoteId, setSelectedTextNoteId] = useState<string | null>(null);
  const [editingTextNote, setEditingTextNote] = useState<DiagramTextNote | null>(null);
  const [selectionBox, setSelectionBox] = useState<CanvasRect | null>(null);
  const [relationshipDialog, setRelationshipDialog] = useState<RelationshipDialogState>(null);
  const [relationshipRouteOffsets, setRelationshipRouteOffsets] = useState<Record<string, RelationshipRouteOffset>>({});
  const [duplicatedTables] = useState<DuplicatedTableState>({ diagramId: null, tables: [] });
  const [isDuplicatingTable] = useState(false);
  const [deletingTableIds] = useState<Set<string>>(() => new Set());
  const [deletedTableIds] = useState<Set<string>>(() => new Set());
  const [deletedRelationshipIds] = useState<Set<string>>(() => new Set());
  const [relationshipRenderDiagramId, setRelationshipRenderDiagramId] = useState<string | null>(null);
  const visibleDiagram = useMemo(() => {
    if (!diagram) {
      return diagram;
    }

    const duplicatedDiagramTables = duplicatedTables.diagramId === diagram.id ? duplicatedTables.tables : [];
    const tables = duplicatedDiagramTables.length > 0
      ? [...diagram.tables.filter((table) => !duplicatedDiagramTables.some((duplicatedTable) => duplicatedTable.id === table.id)), ...duplicatedDiagramTables]
      : diagram.tables;

    if (deletedTableIds.size === 0) {
      return duplicatedDiagramTables.length > 0 ? { ...diagram, tables } : diagram;
    }

    return {
      ...diagram,
      relationships: diagram.relationships.filter(
        (relationship) =>
          !deletedTableIds.has(relationship.foreignKeyTableId) && !deletedTableIds.has(relationship.referencedTableId),
      ),
      tables: tables.filter((table) => !deletedTableIds.has(table.id)),
    };
  }, [deletedTableIds, diagram, duplicatedTables]);
  const tablePositions = useMemo(() => {
    const next: Record<string, { x: number; y: number; width: number; height: number }> = {};
    visibleDiagram?.tables.forEach((table) => {
      const minimumHeight = getRenderedTableHeight(table);
      const size = sizes[table.id] ?? {
        height: Math.max(table.height, minimumHeight),
        width: table.width,
      };
      const displayWidth = getDisplayModeTableNodeWidth(size.width, displayMode);
      const position = positions[table.id] ?? {
        x: table.positionX,
        y: table.positionY,
      };

      next[table.id] = {
        x: position.x,
        y: position.y,
        height: size.height,
        width: displayWidth,
      };
    });

    return next;
  }, [displayMode, positions, sizes, visibleDiagram]);
  const notePositions = useMemo(() => {
    const next: Record<string, { x: number; y: number; width: number; height: number }> = {};
    visibleDiagram?.textNotes.forEach((note) => {
      const position = textNotePositions[note.id] ?? {
        x: note.positionX,
        y: note.positionY,
      };
      const size = textNoteSizes[note.id] ?? {
        height: note.height,
        width: note.width,
      };

      next[note.id] = {
        x: position.x,
        y: position.y,
        height: size.height,
        width: size.width,
      };
    });

    return next;
  }, [textNotePositions, textNoteSizes, visibleDiagram]);
  const shouldRenderRelationships = Boolean(visibleDiagram?.id && relationshipRenderDiagramId === visibleDiagram.id);
  const selectedCanvasTableIds = useMemo(() => {
    const nextSelectedTableIds = new Set(focusedTableIds);

    if (selectedTableId) {
      nextSelectedTableIds.add(selectedTableId);
    }

    return nextSelectedTableIds;
  }, [focusedTableIds, selectedTableId]);
  const selectedCanvasTableId = selectedTableId ?? Array.from(focusedTableIds).at(-1) ?? null;
  const canvasTablePositions = useMemo(() => Object.values(tablePositions), [tablePositions]);
  useEffect(() => {
    onSelectedTableIdsChange?.(Array.from(selectedCanvasTableIds));
  }, [onSelectedTableIdsChange, selectedCanvasTableIds]);
  useEffect(() => {
    return () => {
      relationshipRouteDragCleanupRef.current?.();
    };
  }, []);
  useEffect(() => {
    if (!visibleDiagram?.id) {
      return;
    }

    let secondFrameId: number | null = null;
    const firstFrameId = window.requestAnimationFrame(() => {
      secondFrameId = window.requestAnimationFrame(() => {
        setRelationshipRenderDiagramId(visibleDiagram.id);
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrameId);
      if (secondFrameId !== null) {
        window.cancelAnimationFrame(secondFrameId);
      }
    };
  }, [visibleDiagram?.id]);
  const diagramExtent = useMemo(() => {
    const notePositionList = Object.values(notePositions);
    const relationshipExtentCandidates = shouldRenderRelationships ? visibleDiagram?.relationships ?? [] : [];
    const relationshipRoutePositions =
      relationshipExtentCandidates.flatMap((relationship) => {
        if (deletedRelationshipIds.has(relationship.id)) {
          return [];
        }

        const source = tablePositions[relationship.foreignKeyTableId];
        const target = tablePositions[relationship.referencedTableId];

        if (!source || !target) {
          return [];
        }

        const routeOffset = relationshipRouteOffsets[relationship.id] ?? {
          sourceY: relationship.routeSourceOffsetY ?? 0,
          targetX: relationship.routeTargetOffsetX ?? 0,
          targetY: relationship.routeTargetOffsetY ?? 0,
          targetCornerY: relationship.routeTargetCornerOffsetY ?? 0,
          waypoints: relationship.routeWaypoints ?? null,
          x: relationship.routeBendOffsetX ?? 0,
          y: relationship.routeBendOffsetY ?? 0,
        };
        const { routeSegments = [] } = getOrthogonalRelationshipRoute({
          bendOffset: routeOffset,
          canvasBounds: relationshipRouteCanvasBounds,
          source,
          target,
        });

        return routeSegments.flatMap((segment) => [
          { x: Math.max(0, Math.min(segment.x1, segment.x2)), y: Math.max(0, Math.min(segment.y1, segment.y2)) },
          {
            x: Math.max(segment.x1, segment.x2),
            y: Math.max(segment.y1, segment.y2),
          },
        ]);
      }) ?? [];
    const bounds = getMiniMapBounds([...canvasTablePositions, ...notePositionList, ...relationshipRoutePositions]);

    return {
      height: Math.max(720, bounds.maxY + 80),
      width: Math.max(900, bounds.maxX + 80),
    };
  }, [canvasTablePositions, deletedRelationshipIds, notePositions, relationshipRouteOffsets, shouldRenderRelationships, tablePositions, visibleDiagram]);
  useEffect(() => {
    const canvas = canvasViewportElement ?? canvasRef.current;

    if (!canvas || !selectedTableId) {
      return;
    }

    const position = tablePositions[selectedTableId];

    if (!position) {
      return;
    }

    canvas.scrollTo({
      behavior: "smooth",
      left: Math.max(0, position.x * scale - 80),
      top: Math.max(0, position.y * scale - 80),
    });
  }, [canvasViewportElement, scale, selectedTableId, tablePositions]);
  useEffect(() => {
    if (!relationshipToolActive) {
      return;
    }

    function cancelRelationshipOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      onSetPendingRelationshipStart?.(null);
      setRelationshipDialog(null);
      onCancelRelationship?.();
    }

    window.addEventListener("keydown", cancelRelationshipOnEscape);

    return () => {
      window.removeEventListener("keydown", cancelRelationshipOnEscape);
    };
  }, [onCancelRelationship, onSetPendingRelationshipStart, relationshipToolActive]);
  useEffect(() => {
    function handleTableClipboardShortcut(event: KeyboardEvent) {
      if (!canEdit || !diagram || !folderId || !(event.ctrlKey || event.metaKey) || isEditableShortcutTarget(event.target)) {
        return;
      }

      const key = event.key.toLowerCase();

      if (key === "c") {
        if (!selectedCanvasTableId) {
          return;
        }

        event.preventDefault();
        copiedTableIdRef.current = selectedCanvasTableId;
        return;
      }

      if (key !== "v" || !copiedTableIdRef.current) {
        return;
      }

      event.preventDefault();
      if (duplicatingTableIdRef.current) {
        showToast("테이블 복사 중입니다.", { variant: "info" });
        return;
      }

      const copiedTableId = copiedTableIdRef.current;
      // 테이블 복제도 즉시 서버 저장하지 않고 미저장 버퍼에 임시 테이블로 누적한다.
      const stagedTableId = onStageDuplicateTable?.(copiedTableId) ?? null;
      if (stagedTableId) {
        setFocusedTableIds(new Set([stagedTableId]));
        showToast("테이블을 복사했습니다. 상단 저장 버튼을 눌러 반영해 주세요.", { variant: "info" });
      }
    }

    window.addEventListener("keydown", handleTableClipboardShortcut);

    return () => {
      window.removeEventListener("keydown", handleTableClipboardShortcut);
    };
  }, [canEdit, diagram, folderId, onStageDuplicateTable, selectedCanvasTableId, setFocusedTableIds, showToast]);
  useEffect(() => {
    function handleSelectedTableDeleteShortcut(event: KeyboardEvent) {
      if (!canEdit || !visibleDiagram || !folderId || relationshipToolActive) {
        return;
      }

      if (!shouldDeleteSelectedTableFromKeyboard(event)) {
        return;
      }

      const tableIdsForDelete = getSelectedTableIdsForKeyboardDelete({
        focusedTableIds,
        selectedTableId,
      });

      if (tableIdsForDelete.length === 0) {
        return;
      }

      event.preventDefault();
      // 캔버스 테이블 삭제도 즉시 서버에 요청하지 않고 미저장 삭제 목록에 누적한다.
      onStageDeleteTables?.(tableIdsForDelete);
      setFocusedTableIds((previous) => {
        const next = new Set(previous);
        tableIdsForDelete.forEach((tableIdForDelete) => next.delete(tableIdForDelete));
        return next;
      });
      onSelectCanvas?.();
    }

    window.addEventListener("keydown", handleSelectedTableDeleteShortcut);

    return () => {
      window.removeEventListener("keydown", handleSelectedTableDeleteShortcut);
    };
  }, [
    canEdit,
    focusedTableIds,
    folderId,
    onSelectCanvas,
    onStageDeleteTables,
    relationshipToolActive,
    selectedTableId,
    setFocusedTableIds,
    visibleDiagram,
  ]);

  useEffect(() => {
    function handleSelectedTextNoteDeleteShortcut(event: KeyboardEvent) {
      if (!canEdit || !diagram || !folderId || !selectedTextNoteId || relationshipToolActive) {
        return;
      }

      if (!shouldDeleteSelectedTableFromKeyboard(event)) {
        return;
      }

      event.preventDefault();
      // 텍스트 오브젝트 삭제 역시 미저장 버퍼에 누적한 뒤 저장 버튼으로 일괄 반영한다.
      onStageDeleteTextNote?.(selectedTextNoteId);
      setSelectedTextNoteId(null);
      setEditingTextNote(null);
    }

    window.addEventListener("keydown", handleSelectedTextNoteDeleteShortcut);

    return () => {
      window.removeEventListener("keydown", handleSelectedTextNoteDeleteShortcut);
    };
  }, [canEdit, diagram, folderId, onStageDeleteTextNote, relationshipToolActive, selectedTextNoteId]);
  useEffect(() => {
    function handleSelectedRelationshipDeleteShortcut(event: KeyboardEvent) {
      if (
        !canEdit ||
        !visibleDiagram ||
        !folderId ||
        !selectedRelationshipId ||
        relationshipToolActive
      ) {
        return;
      }

      if (!shouldDeleteSelectedRelationshipFromKeyboard(event)) {
        return;
      }

      event.preventDefault();
      // 관계선 삭제도 즉시 서버 저장하지 않고 미저장 버퍼에 누적한다.
      onStageDeleteRelationship?.(selectedRelationshipId);
      onSelectCanvas?.();
    }

    window.addEventListener("keydown", handleSelectedRelationshipDeleteShortcut);

    return () => {
      window.removeEventListener("keydown", handleSelectedRelationshipDeleteShortcut);
    };
  }, [
    canEdit,
    folderId,
    onSelectCanvas,
    onStageDeleteRelationship,
    relationshipToolActive,
    selectedRelationshipId,
    visibleDiagram,
  ]);

  if (!diagram) {
    return (
      <div className="flex min-h-[560px] items-center justify-center p-5">
        <div className="rounded-md border border-dashed border-border bg-surface px-4 py-8 text-center">
          <p className="text-sm font-semibold">선택된 업무 ERD가 없습니다.</p>
          <p className="mt-1 text-sm text-text-secondary">업무 폴더를 선택하면 ERD 캔버스를 확인할 수 있습니다.</p>
        </div>
      </div>
    );
  }
  const canvasDiagram = visibleDiagram ?? diagram;

  function createLayoutSnapshot(overrides: Partial<Record<string, Partial<DiagramLayoutSnapshot[number]>>> = {}) {
    return (
      canvasDiagram.tables.map((table) => {
        const position = tablePositions[table.id] ?? {
          x: table.positionX,
          y: table.positionY,
          height: table.height,
          width: table.width,
        };
        const override = overrides[table.id] ?? {};

        return {
          id: table.id,
          name: table.name,
          positionX: Math.max(24, Math.round(position.x)),
          positionY: Math.max(24, Math.round(position.y)),
          width: Math.round(position.width),
          height: Math.round(position.height),
          ...override,
        };
      })
    );
  }

  function saveTablePositions(
    positionUpdates: Array<[string, { x: number; y: number }]>,
    beforeSnapshot?: DiagramLayoutSnapshot,
    afterSnapshot?: DiagramLayoutSnapshot,
  ) {
    if (!diagram || !canEdit || positionUpdates.length === 0) {
      return;
    }

    if (beforeSnapshot && afterSnapshot) {
      onLayoutChange?.(beforeSnapshot, afterSnapshot);
    }

    // 테이블 이동은 드래그마다 서버 저장하지 않고 미저장 레이아웃 버퍼에 누적한 뒤 상단 저장 버튼으로 일괄 반영한다.
    const stagedUpdates = positionUpdates.flatMap(([tableId, nextPosition]) => {
      const targetTable = canvasDiagram.tables.find((table) => table.id === tableId);
      if (!targetTable) {
        return [];
      }

      const currentSize = sizes[tableId] ?? {
        width: targetTable.width,
        height: targetTable.height,
      };

      return [{
        tableId,
        positionX: Math.max(24, Math.round(nextPosition.x)),
        positionY: Math.max(24, Math.round(nextPosition.y)),
        width: Math.round(currentSize.width),
        height: Math.round(currentSize.height),
      }];
    });

    if (stagedUpdates.length > 0) {
      onStageTableLayoutChanges?.(stagedUpdates);
    }
  }

  function saveSize(tableId: string, width: number, height: number, beforeSnapshot?: DiagramLayoutSnapshot, afterSnapshot?: DiagramLayoutSnapshot) {
    if (!diagram || !canEdit) {
      return;
    }

    if (beforeSnapshot && afterSnapshot) {
      onLayoutChange?.(beforeSnapshot, afterSnapshot);
    }

    const targetTable = canvasDiagram.tables.find((table) => table.id === tableId);
    if (!targetTable) {
      return;
    }

    const currentPosition = positions[tableId] ?? {
      x: targetTable.positionX,
      y: targetTable.positionY,
    };

    // 테이블 크기 조절 역시 즉시 서버에 요청하지 않고 미저장 레이아웃 버퍼에 반영한다.
    onStageTableLayoutChanges?.([{
      tableId,
      positionX: Math.max(24, Math.round(currentPosition.x)),
      positionY: Math.max(24, Math.round(currentPosition.y)),
      width: Math.round(width),
      height: Math.round(height),
    }]);
  }

  function createTextNote(point: { x: number; y: number }) {
    if (!diagram || !canEdit || !textToolActive) {
      return;
    }

    // 텍스트 오브젝트 생성도 즉시 서버 저장하지 않고 미저장 버퍼에 추가한다.
    onStageCreateTextNote?.({
      x: Math.max(24, Math.round(point.x)),
      y: Math.max(24, Math.round(point.y)),
    });
  }

  function saveTextNotePosition(textNoteId: string, x: number, y: number) {
    if (!diagram || !canEdit) {
      return;
    }

    const targetNote = canvasDiagram.textNotes.find((note) => note.id === textNoteId);
    if (!targetNote) {
      return;
    }

    const currentSize = textNoteSizes[textNoteId] ?? {
      width: targetNote.width,
      height: targetNote.height,
    };

    // 텍스트 오브젝트 이동은 미저장 버퍼에 누적해 상단 저장 버튼으로 일괄 저장한다.
    onStageTextNoteLayoutChange?.(textNoteId, {
      positionX: Math.max(24, Math.round(x)),
      positionY: Math.max(24, Math.round(y)),
      width: Math.round(currentSize.width),
      height: Math.round(currentSize.height),
    });
  }

  function saveTextNoteSize(textNoteId: string, width: number, height: number) {
    if (!diagram || !canEdit) {
      return;
    }

    const targetNote = canvasDiagram.textNotes.find((note) => note.id === textNoteId);
    if (!targetNote) {
      return;
    }

    const currentPosition = textNotePositions[textNoteId] ?? {
      x: targetNote.positionX,
      y: targetNote.positionY,
    };

    // 텍스트 오브젝트 크기 조절도 미저장 버퍼에 누적한다.
    onStageTextNoteLayoutChange?.(textNoteId, {
      positionX: Math.max(24, Math.round(currentPosition.x)),
      positionY: Math.max(24, Math.round(currentPosition.y)),
      width: Math.round(width),
      height: Math.round(height),
    });
  }

  function saveTextNoteContent(textNoteId: string, content: string, fontSize: number) {
    if (!diagram || !canEdit) {
      return;
    }

    // 텍스트 내용/폰트 수정도 미저장 버퍼에 누적한다.
    onStageTextNoteContentChange?.(textNoteId, content, fontSize);
  }

  function deleteTextNote(textNoteId: string) {
    if (!diagram || !canEdit) {
      return;
    }

    // 텍스트 삭제도 미저장 버퍼에 누적한다.
    onStageDeleteTextNote?.(textNoteId);
    setSelectedTextNoteId(null);
    setEditingTextNote(null);
  }

  function saveRelationshipRoute(relationshipId: string, offset: RelationshipRouteOffset) {
    if (!diagram || !canEdit) {
      return;
    }

    // 꺾은선 이동마다 서버 요청을 보내지 않고 미저장 버퍼에 누적해 저장 버튼으로 일괄 반영한다.
    onStageRelationshipRouteChange?.(relationshipId, {
      x: Math.round(offset.x),
      y: Math.round(offset.y),
      sourceY: Math.round(offset.sourceY),
      targetX: Math.round(offset.targetX),
      targetY: Math.round(offset.targetY),
      targetCornerY: Math.round(offset.targetCornerY),
      waypoints: offset.waypoints ?? null,
    });
  }

  function clearRelationshipRouteDragListeners() {
    relationshipRouteDragCleanupRef.current?.();
    relationshipRouteDragCleanupRef.current = null;
  }

  function getNextRelationshipRouteOffset(
    state: RelationshipRouteDragState,
    clientX: number,
    clientY: number,
  ): { moved: boolean; nextOffset: RelationshipRouteOffset } {
    const deltaX = (clientX - state.startClientX) / scale;
    const deltaY = (clientY - state.startClientY) / scale;
    const delta = state.dragAxis === "x" ? deltaX : deltaY;
    const startOffset = {
      sourceY: state.startSourceY,
      targetX: state.startTargetX,
      targetY: state.startTargetY,
      targetCornerY: state.startTargetCornerY,
      waypoints: state.startWaypoints,
      x: state.startOffsetX,
      y: state.startOffsetY,
    };

    return {
      moved: state.moved || Math.abs(deltaX) >= 1 || Math.abs(deltaY) >= 1,
      nextOffset: getNextRelationshipRouteOffsetForSegmentDrag({
        bendOffset: startOffset,
        canvasBounds: relationshipRouteCanvasBounds,
        delta,
        dragOffsetKey: state.dragOffsetKey,
        dragOffsetKeys: state.dragOffsetKeys,
        orientation: state.orientation,
        segmentId: state.segmentId,
        source: state.source,
        startCoordinate: state.startSegmentCoordinate,
        target: state.target,
      }),
    };
  }

  function updateRelationshipRouteDragFromPointer(pointerId: number, clientX: number, clientY: number) {
    const state = relationshipRouteDragState.current;

    if (!state || state.pointerId !== pointerId) {
      return;
    }

    const { moved, nextOffset } = getNextRelationshipRouteOffset(state, clientX, clientY);

    relationshipRouteDragState.current = {
      ...state,
      moved,
    };
    setRelationshipRouteOffsets((previous) => ({
      ...previous,
      [state.relationshipId]: nextOffset,
    }));
  }

  function completeRelationshipRouteDragFromPointer(pointerId: number, clientX: number, clientY: number) {
    const state = relationshipRouteDragState.current;

    if (!state || state.pointerId !== pointerId) {
      return;
    }

    const { moved, nextOffset } = getNextRelationshipRouteOffset(state, clientX, clientY);
    clearRelationshipRouteDragListeners();
    relationshipRouteDragState.current = null;

    if (moved) {
      setRelationshipRouteOffsets((previous) => ({
        ...previous,
        [state.relationshipId]: nextOffset,
      }));
      saveRelationshipRoute(state.relationshipId, nextOffset);
    }
  }

  function startRelationshipRouteDrag(
    event: React.PointerEvent<SVGElement>,
    relationship: DiagramRelationship,
    dragAxis: "x" | "y",
    dragOffsetKey: RelationshipRouteOffsetKey,
    dragOffsetKeys: RelationshipRouteOffsetKey[],
    orientation: "horizontal" | "vertical",
    segmentId: string,
    startSegmentCoordinate: number,
    source: RelationshipRouteNodePosition,
    target: RelationshipRouteNodePosition,
  ) {
    // 좌클릭(기본 버튼)일 때만 관계선 경로 드래그를 시작한다.
    if (event.button !== 0) {
      return;
    }

    if (!canEdit || relationshipToolActive || relationship.id !== selectedRelationshipId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    clearRelationshipRouteDragListeners();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Some browser automation paths do not expose a native active pointer,
      // while real pointer drags continue through the window listeners below.
    }
    const currentOffset = relationshipRouteOffsets[relationship.id] ?? {
      sourceY: relationship.routeSourceOffsetY ?? 0,
      targetX: relationship.routeTargetOffsetX ?? 0,
      targetY: relationship.routeTargetOffsetY ?? 0,
      targetCornerY: relationship.routeTargetCornerOffsetY ?? 0,
      waypoints: relationship.routeWaypoints ?? null,
      x: relationship.routeBendOffsetX ?? 0,
      y: relationship.routeBendOffsetY ?? 0,
    };
    relationshipRouteDragState.current = {
      dragAxis,
      dragOffsetKey,
      dragOffsetKeys,
      moved: false,
      orientation,
      pointerId: event.pointerId,
      relationshipId: relationship.id,
      segmentId,
      source,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startSegmentCoordinate,
      startSourceY: currentOffset.sourceY,
      startTargetX: currentOffset.targetX,
      startTargetY: currentOffset.targetY,
      startTargetCornerY: currentOffset.targetCornerY,
      startOffsetX: currentOffset.x,
      startOffsetY: currentOffset.y,
      startWaypoints: currentOffset.waypoints ?? null,
      target,
    };
    const handleWindowPointerMove = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== event.pointerId) {
        return;
      }

      pointerEvent.preventDefault();
      updateRelationshipRouteDragFromPointer(pointerEvent.pointerId, pointerEvent.clientX, pointerEvent.clientY);
    };
    const handleWindowPointerComplete = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== event.pointerId) {
        return;
      }

      pointerEvent.preventDefault();
      completeRelationshipRouteDragFromPointer(pointerEvent.pointerId, pointerEvent.clientX, pointerEvent.clientY);
    };

    window.addEventListener("pointermove", handleWindowPointerMove, { passive: false });
    window.addEventListener("pointerup", handleWindowPointerComplete, { passive: false });
    window.addEventListener("pointercancel", handleWindowPointerComplete, { passive: false });
    relationshipRouteDragCleanupRef.current = () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerComplete);
      window.removeEventListener("pointercancel", handleWindowPointerComplete);
    };
  }

  function updateRelationshipRouteDrag(event: React.PointerEvent<SVGElement>) {
    const state = relationshipRouteDragState.current;

    if (!state || state.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    updateRelationshipRouteDragFromPointer(event.pointerId, event.clientX, event.clientY);
  }

  function completeRelationshipRouteDrag(event: React.PointerEvent<SVGElement>) {
    const state = relationshipRouteDragState.current;

    if (!state || state.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    completeRelationshipRouteDragFromPointer(event.pointerId, event.clientX, event.clientY);
  }

  function getRelationshipRouteOffsetKeys(segment: { dragOffsetKey: string; dragOffsetKeys?: string[] }): RelationshipRouteOffsetKey[] {
    const offsetKeys = (segment.dragOffsetKeys?.length ? segment.dragOffsetKeys : [segment.dragOffsetKey]).filter(
      (offsetKey): offsetKey is RelationshipRouteOffsetKey =>
        relationshipRouteOffsetKeySet.has(offsetKey as RelationshipRouteOffsetKey),
    );

    return offsetKeys.length > 0 ? offsetKeys : ["y"];
  }

  function fitTableHeightToColumns(tableId: string, width: number, currentHeight: number, nextHeight: number, minHeight: number) {
    const targetHeight = getNextTableNodeSize({
      deltaX: 0,
      deltaY: nextHeight - currentHeight,
      maxHeight: Math.max(currentHeight, nextHeight),
      minHeight,
      startHeight: currentHeight,
      startWidth: width,
    }).height;

    setSizes((previous) => ({
      ...previous,
      [tableId]: {
        width,
        height: targetHeight,
      },
    }));
    saveSize(
      tableId,
      width,
      targetHeight,
      createLayoutSnapshot({
        [tableId]: {
          width: Math.round(width),
          height: Math.round(currentHeight),
        },
      }),
      createLayoutSnapshot({
        [tableId]: {
          width: Math.round(width),
          height: Math.round(targetHeight),
        },
      }),
    );
  }

  function openTableDetails(
    tableId: string,
    details: { columnId?: string; relationshipId?: string; tab?: "table" | "columns" | "relationships" } = {},
  ) {
    logProjectTableDetailDebug("canvas.openTableDetails", {
      details,
      folderId,
      hasOnSelectTable: Boolean(onSelectTable),
      projectId,
      tableId,
    });

    if (onSelectTable) {
      onSelectTable(tableId, details);
      return;
    }

    const params = new URLSearchParams({
      folderId,
      tableId,
    });

    if (details.tab) {
      params.set("tab", details.tab);
    }

    if (details.columnId) {
      params.set("columnId", details.columnId);
    }

    if (details.relationshipId) {
      params.set("relationshipId", details.relationshipId);
    }

    router.push(`/projects/${projectId}?${params.toString()}`);
  }

  function stopTableDetailDoubleClick(event: React.MouseEvent<Element>) {
    event.preventDefault();
    event.stopPropagation();
  }

  function openTableTabFromDoubleClick(tableId: string, event: React.MouseEvent<Element>) {
    if (relationshipToolActive) {
      logProjectTableDetailDebug("canvas.doubleClick.blocked.relationshipTool", { tableId });
      return;
    }

    stopTableDetailDoubleClick(event);
    logProjectTableDetailDebug("canvas.doubleClick.openTableTab", { tableId });
    openTableDetails(tableId, { tab: "table" });
  }

  function openColumnTabFromDoubleClick(tableId: string, columnId: string, event: React.MouseEvent<Element>) {
    if (relationshipToolActive) {
      logProjectTableDetailDebug("canvas.doubleClick.blocked.relationshipTool", { columnId, tableId });
      return;
    }

    stopTableDetailDoubleClick(event);
    logProjectTableDetailDebug("canvas.doubleClick.openColumnTab", { columnId, tableId });
    openTableDetails(tableId, { columnId, tab: "columns" });
  }

  function openRelationshipsTabFromDoubleClick(tableId: string, event: React.MouseEvent<Element>) {
    if (relationshipToolActive) {
      logProjectTableDetailDebug("canvas.doubleClick.blocked.relationshipTool", { tableId });
      return;
    }

    stopTableDetailDoubleClick(event);
    logProjectTableDetailDebug("canvas.doubleClick.openRelationshipsTab", { tableId });
    openTableDetails(tableId, { tab: "relationships" });
  }

  function openRelationshipDetailsFromDoubleClick(relationship: DiagramRelationship, event: React.MouseEvent<Element>) {
    if (relationshipToolActive) {
      return;
    }

    stopTableDetailDoubleClick(event);
    openTableDetails(relationship.foreignKeyTableId, {
      relationshipId: relationship.id,
      tab: "relationships",
    });
  }

  function handleTableDoubleClick(tableId: string, event: React.MouseEvent<HTMLDivElement>) {
    if (relationshipToolActive) {
      logProjectTableDetailDebug("canvas.doubleClick.ignored.relationshipTool", { tableId });
      return;
    }

    const target = event.target instanceof Element ? event.target : null;
    logProjectTableDetailDebug("canvas.doubleClick.received", {
      tableId,
      target: getProjectTableDetailDebugTarget(target),
    });

    if (target?.closest("[data-canvas-resize-handle]")) {
      logProjectTableDetailDebug("canvas.doubleClick.ignored.resizeHandle", { tableId });
      return;
    }

    if (target?.closest("[data-canvas-constraint-trigger]")) {
      openRelationshipsTabFromDoubleClick(tableId, event);
      return;
    }

    const columnRow = target?.closest<HTMLElement>("[data-canvas-column-row]");
    const columnId = columnRow?.dataset.columnId;

    if (columnId) {
      openColumnTabFromDoubleClick(tableId, columnId, event);
      return;
    }

    openTableTabFromDoubleClick(tableId, event);
  }

  function getProjectTableDetailDebugTarget(target: Element | null) {
    if (!target) {
      return null;
    }

    return {
      ariaLabel: target.getAttribute("aria-label"),
      className: target.getAttribute("class"),
      columnId: target.closest<HTMLElement>("[data-canvas-column-row]")?.dataset.columnId ?? null,
      isColumnRow: Boolean(target.closest("[data-canvas-column-row]")),
      isConstraintTrigger: Boolean(target.closest("[data-canvas-constraint-trigger]")),
      isResizeHandle: Boolean(target.closest("[data-canvas-resize-handle]")),
      isTableHeader: Boolean(target.closest("[data-canvas-table-header]")),
      tagName: target.tagName,
      text: target.textContent?.trim().slice(0, 80) ?? "",
    };
  }

  function selectCanvasTable(tableId: string, event: React.PointerEvent<HTMLDivElement>) {
    const nextFocusedTableIds = getNextFocusedTableIds(focusedTableIds, tableId, event);
    clearProjectTableSelectionForCanvasSelection({
      nextSelectedTableIds: Array.from(nextFocusedTableIds),
    });
    setFocusedTableIds(nextFocusedTableIds);
  }

  function getNextFocusedTableIds(
    currentTableIds: Set<string>,
    tableId: string,
    event: React.PointerEvent<HTMLDivElement>,
  ) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      const nextSelectedTableIds = new Set(currentTableIds);

      if (nextSelectedTableIds.has(tableId)) {
        nextSelectedTableIds.delete(tableId);
      } else {
        nextSelectedTableIds.add(tableId);
      }

      return nextSelectedTableIds;
    }

    return new Set([tableId]);
  }

  function getTableDragTargetIds(tableId: string) {
    return selectedCanvasTableIds.has(tableId) ? Array.from(selectedCanvasTableIds) : [tableId];
  }

  function getTableDragStartPositions(tableIds: string[]) {
    return Object.fromEntries(
      tableIds.map((targetTableId) => {
        const targetPosition = tablePositions[targetTableId];

        return [
          targetTableId,
          {
            x: targetPosition?.x ?? 24,
            y: targetPosition?.y ?? 24,
          },
        ];
      }),
    );
  }

  function getDraggedTablePositionUpdates(current: DragState, event: React.PointerEvent<HTMLDivElement>) {
    const deltaX = event.clientX - current.startClientX;
    const deltaY = event.clientY - current.startClientY;

    return Object.entries(current.startTablePositions).map(([tableId, startPosition]) => [
      tableId,
      {
        x: Math.max(24, startPosition.x + deltaX),
        y: Math.max(24, startPosition.y + deltaY),
      },
    ] as [string, { x: number; y: number }]);
  }

  function clearProjectTableSelectionForCanvasSelection({
    nextSelectedTableIds = [],
    nextSelectedTextNoteId = null,
  }: {
    nextSelectedTableIds?: string[];
    nextSelectedTextNoteId?: string | null;
  }) {
    if (
      !shouldClearProjectTableSelectionForCanvasSelection({
        nextSelectedTableIds,
        nextSelectedTextNoteId,
        selectedTableId,
      })
    ) {
      return;
    }

    if (onSelectCanvas) {
      onSelectCanvas();
      return;
    }

    router.push(`/projects/${projectId}?folderId=${folderId}`);
  }

  function getCanvasPointFromClient(clientX: number, clientY: number) {
    const canvas = canvasViewportElement ?? canvasRef.current;

    if (!canvas) {
      return null;
    }

    const rect = canvas.getBoundingClientRect();

    return {
      x: (canvas.scrollLeft + clientX - rect.left) / scale,
      y: (canvas.scrollTop + clientY - rect.top) / scale,
    };
  }

  function getCanvasPoint(event: React.PointerEvent<HTMLDivElement>) {
    return getCanvasPointFromClient(event.clientX, event.clientY);
  }

  function getSelectionBoxRect(selection: SelectionBoxState): CanvasRect {
    const x = Math.min(selection.startX, selection.currentX);
    const y = Math.min(selection.startY, selection.currentY);

    return {
      x,
      y,
      width: Math.abs(selection.currentX - selection.startX),
      height: Math.abs(selection.currentY - selection.startY),
    };
  }

  function isCanvasAreaSelectionBlocked(target: EventTarget | null) {
    return target instanceof Element && Boolean(target.closest("[data-canvas-table-node], [data-canvas-text-note], a, button, input, textarea, select"));
  }

  function startCanvasAreaSelection(event: React.PointerEvent<HTMLDivElement>) {
    // 좌클릭(기본 버튼)만 영역 선택 또는 텍스트 생성을 시작하고, 휠/우클릭은 제외한다.
    if (event.button !== 0) {
      return;
    }

    if (canvasPanActive || relationshipToolActive || isCanvasAreaSelectionBlocked(event.target)) {
      return;
    }

    const point = getCanvasPoint(event);

    if (!point) {
      return;
    }

    if (textToolActive) {
      event.preventDefault();
      createTextNote(point);
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    selectionBoxState.current = {
      currentX: point.x,
      currentY: point.y,
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
    };
    setSelectionBox({
      x: point.x,
      y: point.y,
      width: 0,
      height: 0,
    });
  }

  function updateCanvasAreaSelection(event: React.PointerEvent<HTMLDivElement>) {
    const current = selectionBoxState.current;

    if (!current || current.pointerId !== event.pointerId) {
      return;
    }

    const point = getCanvasPoint(event);

    if (!point) {
      return;
    }

    event.preventDefault();
    current.currentX = point.x;
    current.currentY = point.y;
    setSelectionBox(getSelectionBoxRect(current));
  }

  function completeCanvasAreaSelection(event: React.PointerEvent<HTMLDivElement>) {
    const current = selectionBoxState.current;

    if (!current || current.pointerId !== event.pointerId) {
      return;
    }

    selectionBoxState.current = null;
    const nextSelectionBox = getSelectionBoxRect(current);
    setSelectionBox(null);

    if (nextSelectionBox.width < 4 && nextSelectionBox.height < 4) {
      clearCanvasTableSelection();
      return;
    }

    const selectedTableIds = getTablesInSelectionBox(tablePositions, nextSelectionBox);
    const selectedTextNoteIds = getTextNotesInSelectionBox(notePositions, nextSelectionBox);
    clearProjectTableSelectionForCanvasSelection({
      nextSelectedTableIds: selectedTableIds,
      nextSelectedTextNoteId: selectedTextNoteIds[0] ?? null,
    });
    setFocusedTableIds(new Set(selectedTableIds));
    setSelectedTextNoteId(selectedTextNoteIds[0] ?? null);
  }

  function clearCanvasTableSelection() {
    setFocusedTableIds(new Set());
    setSelectedTextNoteId(null);

    if (onSelectCanvas) {
      onSelectCanvas();
      return;
    }

    router.push(`/projects/${projectId}?folderId=${folderId}`);
  }

  function cancelCanvasAreaSelection() {
    selectionBoxState.current = null;
    setSelectionBox(null);
  }

  function selectRelationshipTable(table: DiagramTable) {
    if (!diagram || !canEdit || !relationshipToolActive) {
      return;
    }

    if (!pendingRelationshipStart) {
      onSetPendingRelationshipStart?.({ tableId: table.id });
      return;
    }

    if (pendingRelationshipStart.tableId === table.id) {
      onSetPendingRelationshipStart?.(null);
      return;
    }

    const firstTable = canvasDiagram.tables.find((candidate) => candidate.id === pendingRelationshipStart.tableId);

    if (!firstTable) {
      onSetPendingRelationshipStart?.(null);
      return;
    }

    setRelationshipDialog({
      type: relationshipType,
      firstTable,
      secondTable: table,
    });
  }

  function createRelationshipFromDialog(formData: FormData) {
    if (!diagram) {
      return;
    }

    formData.set("projectId", projectId);
    formData.set("folderId", folderId);
    formData.set("diagramId", diagram.id);
    formData.set("panelMode", "1");
    formData.set(
      "returnTo",
      `/projects/${projectId}?folderId=${folderId}&tableId=${String(formData.get("foreignKeyTableId"))}&tab=relationships`,
    );

    runRelationshipMutation(formData);
  }

  function createManyToManyRelationship(firstTable: DiagramTable, secondTable: DiagramTable) {
    const firstColumn = firstTable.columns.find((column) => column.isPrimaryKey) ?? firstTable.columns[0] ?? null;
    const secondColumn = secondTable.columns.find((column) => column.isPrimaryKey) ?? secondTable.columns[0] ?? null;

    if (!diagram || !firstColumn || !secondColumn) {
      return;
    }

    const formData = new FormData();
    formData.set("projectId", projectId);
    formData.set("folderId", folderId);
    formData.set("diagramId", diagram.id);
    formData.set("relationshipType", "MANY_TO_MANY");
    formData.set("foreignKeyTableId", firstTable.id);
    formData.set("foreignKeyColumnId", firstColumn.id);
    formData.set("referencedTableId", secondTable.id);
    formData.set("referencedColumnId", secondColumn.id);
    formData.set("panelMode", "1");
    formData.set(
      "returnTo",
      `/projects/${projectId}?folderId=${folderId}&tableId=${firstTable.id}&tab=relationships`,
    );

    runRelationshipMutation(formData);
  }

  function runRelationshipMutation(formData: FormData) {
    setRelationshipDialog(null);
    onSetPendingRelationshipStart?.(null);
    onCompleteRelationship?.();
    // 관계선 생성도 즉시 서버 저장하지 않고 미저장 버퍼에 누적한다.
    onStageCreateRelationship?.(formData);
  }

  function submitCreateTable(formData: FormData) {
    formData.set("panelMode", "1");
    // 캔버스 내 새 테이블 생성도 즉시 서버 저장하지 않고 미저장 버퍼에 누적한다.
    onStageCreateTable?.(formData);
  }

  const relationshipRenderCandidates = shouldRenderRelationships ? canvasDiagram.relationships : [];
  const renderedRelationships = selectedRelationshipId && shouldRenderRelationships
    ? [...canvasDiagram.relationships].sort((firstRelationship, secondRelationship) => {
        if (firstRelationship.id === selectedRelationshipId) {
          return 1;
        }

        if (secondRelationship.id === selectedRelationshipId) {
          return -1;
        }

        return 0;
      })
    : relationshipRenderCandidates;
  const selectedRelationshipRouteOverlay =
    shouldRenderRelationships && selectedRelationshipId && canEdit && !relationshipToolActive
      ? (() => {
          const relationship = canvasDiagram.relationships.find((item) => item.id === selectedRelationshipId);

          if (!relationship) {
            return null;
          }

          const sourcePosition = tablePositions[relationship.foreignKeyTableId];
          const targetPosition = tablePositions[relationship.referencedTableId];

          if (!sourcePosition || !targetPosition) {
            return null;
          }

          const routeOffset = relationshipRouteOffsets[relationship.id] ?? {
            sourceY: relationship.routeSourceOffsetY ?? 0,
            targetX: relationship.routeTargetOffsetX ?? 0,
            targetY: relationship.routeTargetOffsetY ?? 0,
            targetCornerY: relationship.routeTargetCornerOffsetY ?? 0,
            waypoints: relationship.routeWaypoints ?? null,
            x: relationship.routeBendOffsetX ?? 0,
            y: relationship.routeBendOffsetY ?? 0,
          };
          const { routeSegments = [] } = getOrthogonalRelationshipRoute({
            bendOffset: routeOffset,
            canvasBounds: relationshipRouteCanvasBounds,
            source: sourcePosition,
            target: targetPosition,
          });

          return {
            relationship,
            relationshipHandleSegments: getRelationshipRouteHandleSegments(routeSegments),
            source: sourcePosition,
            target: targetPosition,
          };
        })()
      : null;

  function renderRelationshipRouteHandleElements(
    relationship: DiagramRelationship,
    relationshipHandleSegments: ReturnType<typeof getRelationshipRouteHandleSegments>,
    source: RelationshipRouteNodePosition,
    target: RelationshipRouteNodePosition,
  ) {
    return (
      <>
        {relationshipHandleSegments.map((segment) => {
          const orientation: "horizontal" | "vertical" = segment.orientation === "horizontal" ? "horizontal" : "vertical";
          const dragAxis: "x" | "y" = segment.dragAxis === "x" ? "x" : "y";
          const dragOffsetKeys = getRelationshipRouteOffsetKeys(segment);
          const dragOffsetKey = dragOffsetKeys[0];
          const startSegmentCoordinate = orientation === "horizontal" ? segment.y1 : segment.x1;
          const cursorClass = orientation === "horizontal" ? "cursor-ns-resize" : "cursor-ew-resize";

          return (
            <path
              key={`${relationship.id}-${segment.id}-hitbox`}
              className={`pointer-events-auto ${cursorClass}`}
              data-canvas-relationship-route-drag-axis={dragAxis}
              data-canvas-relationship-route-offset-key={dragOffsetKey}
              data-canvas-relationship-route-offset-keys={dragOffsetKeys.join(",")}
              data-canvas-relationship-route-segment-id={segment.id}
              data-canvas-relationship-route-target="hitbox"
              d={`M ${segment.x1} ${segment.y1} L ${segment.x2} ${segment.y2}`}
              fill="none"
              pointerEvents="stroke"
              stroke="transparent"
              strokeLinecap="round"
              strokeWidth="18"
              onPointerCancel={completeRelationshipRouteDrag}
              onPointerDown={(event) =>
                startRelationshipRouteDrag(
                  event,
                  relationship,
                  dragAxis,
                  dragOffsetKey,
                  dragOffsetKeys,
                  orientation,
                  segment.id,
                  startSegmentCoordinate,
                  source,
                  target,
                )
              }
              onPointerMove={updateRelationshipRouteDrag}
              onPointerUp={completeRelationshipRouteDrag}
            />
          );
        })}
        {relationshipHandleSegments.map((segment) => {
          const midpointX = Math.round((segment.x1 + segment.x2) / 2);
          const midpointY = Math.round((segment.y1 + segment.y2) / 2);
          const orientation: "horizontal" | "vertical" = segment.orientation === "horizontal" ? "horizontal" : "vertical";
          const dragAxis: "x" | "y" = segment.dragAxis === "x" ? "x" : "y";
          const dragOffsetKeys = getRelationshipRouteOffsetKeys(segment);
          const dragOffsetKey = dragOffsetKeys[0];
          const startSegmentCoordinate = orientation === "horizontal" ? segment.y1 : segment.x1;
          const cursorClass = orientation === "horizontal" ? "cursor-ns-resize" : "cursor-ew-resize";

          return (
            <circle
              key={`${relationship.id}-${segment.id}-handle`}
              className={`pointer-events-auto ${cursorClass}`}
              data-canvas-relationship-route-drag-axis={dragAxis}
              data-canvas-relationship-route-offset-key={dragOffsetKey}
              data-canvas-relationship-route-offset-keys={dragOffsetKeys.join(",")}
              data-canvas-relationship-route-segment-id={segment.id}
              data-canvas-relationship-route-target="handle"
              cx={midpointX}
              cy={midpointY}
              fill="var(--surface)"
              r="4"
              stroke="var(--accent)"
              strokeWidth="1.5"
              onPointerCancel={completeRelationshipRouteDrag}
              onPointerDown={(event) =>
                startRelationshipRouteDrag(
                  event,
                  relationship,
                  dragAxis,
                  dragOffsetKey,
                  dragOffsetKeys,
                  orientation,
                  segment.id,
                  startSegmentCoordinate,
                  source,
                  target,
                )
              }
              onPointerMove={updateRelationshipRouteDrag}
              onPointerUp={completeRelationshipRouteDrag}
            />
          );
        })}
      </>
    );
  }

  return (
    <div
      ref={canvasRef}
      className="relative min-h-[720px] min-w-[900px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          if (relationshipToolActive) {
            onSetPendingRelationshipStart?.(null);
            setRelationshipDialog(null);
            onCancelRelationship?.();
            return;
          }

          if (onSelectCanvas) {
            onSelectCanvas();
            return;
          }

          router.push(`/projects/${projectId}?folderId=${folderId}`);
        }
      }}
      onScroll={onCanvasViewportScroll}
    >
      {canvasDiagram.tables.length === 0 && canvasDiagram.textNotes.length === 0 && !textToolActive ? (
        <div className="flex min-h-[560px] items-center justify-center p-5">
          <div className="rounded-md border border-dashed border-border bg-surface px-4 py-8 text-center">
            <p className="text-sm font-semibold">비어 있는 업무 ERD입니다.</p>
            <p className="mt-1 text-sm text-text-secondary">새 테이블을 추가하면 이 캔버스에 노드가 배치됩니다.</p>
            {canEdit ? (
              <div className="mt-4 flex justify-center">
                <CreateTableMenu
                  createTableAction={submitCreateTable}
                  folderId={folderId}
                  projectId={projectId}
                  variant="primary"
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <div
            className="relative p-6"
            style={{
              height: diagramExtent.height * scale,
              width: diagramExtent.width * scale,
            }}
          >
            {isDuplicatingTable ? (
              <div
                aria-live="polite"
                className="pointer-events-none absolute right-4 top-4 z-50 w-64 overflow-hidden rounded-md border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-text-secondary shadow-sm"
                data-canvas-table-duplicate-progress
                role="status"
              >
                <style>
                  {`
                    @keyframes weberd-table-duplicate-progress {
                      0% { transform: translate3d(-130%, 0, 0); }
                      100% { transform: translate3d(230%, 0, 0); }
                    }
                  `}
                </style>
                <span className="block text-text-primary">테이블을 복사하는 중</span>
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-accent-muted" aria-hidden>
                  <span
                    className="block h-full w-1/2 rounded-full bg-accent"
                    style={{
                      animation: "weberd-table-duplicate-progress 1.1s ease-in-out infinite",
                      transform: "translate3d(-130%, 0, 0)",
                      willChange: "transform",
                    }}
                  />
                </span>
              </div>
            ) : null}
          <div
            className="absolute left-0 top-0 select-none"
            onPointerCancel={() => {
              cancelCanvasAreaSelection();
            }}
            onPointerDown={startCanvasAreaSelection}
            onPointerMove={updateCanvasAreaSelection}
            onPointerUp={completeCanvasAreaSelection}
            style={{
              height: diagramExtent.height,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              width: diagramExtent.width,
            }}
          >
          {selectionBox ? (
            <div
              aria-label="테이블 영역 선택"
              className="pointer-events-none absolute z-30 rounded-sm border border-accent bg-accent-muted/30"
              style={{
                height: selectionBox.height,
                left: selectionBox.x,
                top: selectionBox.y,
                width: selectionBox.width,
              }}
            />
          ) : null}
          <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            <defs>
              <marker id="relationship-one" markerHeight="18" markerWidth="18" orient="auto-start-reverse" refX="9" refY="9">
                <path d="M9 2 L9 16" stroke="var(--text-primary)" strokeLinecap="round" strokeWidth="2.4" />
              </marker>
              <marker id="relationship-many-start" markerHeight="22" markerWidth="22" orient="auto" refX="3" refY="11">
                <path
                  d="M3 3 L17 11 L3 19 M17 11 L3 11"
                  fill="none"
                  stroke="var(--text-primary)"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                />
              </marker>
              <marker id="relationship-many-end" markerHeight="22" markerWidth="22" orient="auto" refX="17" refY="11">
                <path
                  d="M17 3 L3 11 L17 19 M3 11 L17 11"
                  fill="none"
                  stroke="var(--text-primary)"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                />
              </marker>
              <marker id="relationship-one-selected" markerHeight="18" markerWidth="18" orient="auto-start-reverse" refX="9" refY="9">
                <path d="M9 2 L9 16" stroke="var(--accent)" strokeLinecap="round" strokeWidth="2.6" />
              </marker>
              <marker id="relationship-many-start-selected" markerHeight="22" markerWidth="22" orient="auto" refX="3" refY="11">
                <path
                  d="M3 3 L17 11 L3 19 M17 11 L3 11"
                  fill="none"
                  stroke="var(--accent)"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                />
              </marker>
              <marker id="relationship-many-end-selected" markerHeight="22" markerWidth="22" orient="auto" refX="17" refY="11">
                <path
                  d="M17 3 L3 11 L17 19 M3 11 L17 11"
                  fill="none"
                  stroke="var(--accent)"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                />
              </marker>
            </defs>
            {renderedRelationships.map((relationship) => {
              if (deletedRelationshipIds.has(relationship.id)) {
                return null;
              }

              const sourceTable = canvasDiagram.tables.find((table) => table.id === relationship.foreignKeyTableId);
              const targetTable = canvasDiagram.tables.find((table) => table.id === relationship.referencedTableId);
              const sourcePosition = tablePositions[relationship.foreignKeyTableId];
              const targetPosition = tablePositions[relationship.referencedTableId];

              if (!sourceTable || !targetTable || !sourcePosition || !targetPosition) {
                return null;
              }

              const source = sourcePosition;
              const target = targetPosition;

              const selected = relationship.id === selectedRelationshipId;
              const markers = getRelationshipLineMarkers(relationship.relationshipType);
              const markerSuffix = selected ? "-selected" : "";
              const startMarkerId =
                markers.start === "many" ? `relationship-many-start${markerSuffix}` : `relationship-one${markerSuffix}`;
              const endMarkerId =
                markers.end === "many" ? `relationship-many-end${markerSuffix}` : `relationship-one${markerSuffix}`;
              const routeOffset = relationshipRouteOffsets[relationship.id] ?? {
                sourceY: relationship.routeSourceOffsetY ?? 0,
                targetX: relationship.routeTargetOffsetX ?? 0,
                targetY: relationship.routeTargetOffsetY ?? 0,
                targetCornerY: relationship.routeTargetCornerOffsetY ?? 0,
                waypoints: relationship.routeWaypoints ?? null,
                x: relationship.routeBendOffsetX ?? 0,
                y: relationship.routeBendOffsetY ?? 0,
              };
              const { pathD } = getOrthogonalRelationshipRoute({
                bendOffset: routeOffset,
                canvasBounds: relationshipRouteCanvasBounds,
                source,
                target,
              });

              return (
                <g key={relationship.id}>
                <a
                  className="pointer-events-auto"
                  data-canvas-relationship-link
                  href={`/projects/${projectId}?folderId=${folderId}&relationshipId=${relationship.id}`}
                  onClick={(event) => {
                    if (!onSelectRelationship) {
                      return;
                    }

                    event.preventDefault();
                    setFocusedTableIds(new Set());
                    setSelectedTextNoteId(null);
                    onSelectRelationship(relationship.id);
                  }}
                  onDoubleClick={(event) => openRelationshipDetailsFromDoubleClick(relationship, event)}
                >
                  <path
                    d={pathD}
                    fill="none"
                    markerEnd="none"
                    markerStart="none"
                    pointerEvents="stroke"
                    stroke="transparent"
                    strokeLinecap="round"
                    strokeWidth="16"
                  />
                  <path
                    d={pathD}
                    markerEnd={`url(#${endMarkerId})`}
                    markerStart={`url(#${startMarkerId})`}
                    pointerEvents="stroke"
                    stroke={selected ? "var(--accent)" : "var(--text-primary)"}
                    fill="none"
                    strokeWidth={selected ? 2 : 1.25}
                  />
                </a>
                </g>
              );
            })}
          </svg>
          {canvasDiagram.textNotes.map((note) => {
            const position = notePositions[note.id] ?? {
              height: note.height,
              width: note.width,
              x: note.positionX,
              y: note.positionY,
            };
            const selected = selectedTextNoteId === note.id;

            return (
              <div
                className={`absolute z-10 rounded-md border bg-surface/95 px-3 py-2 text-text-primary shadow-sm ${
                  selected && !canvasPanActive && !relationshipToolActive ? "border-accent ring-2 ring-accent-muted" : "border-border-subtle"
                } ${canEdit && !canvasPanActive && !relationshipToolActive ? "cursor-grab active:cursor-grabbing" : ""}`}
                data-canvas-text-note
                key={note.id}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();

                  if (canvasPanActive || relationshipToolActive) {
                    return;
                  }

                  setFocusedTableIds(new Set());
                  setSelectedTextNoteId(note.id);
                  clearProjectTableSelectionForCanvasSelection({
                    nextSelectedTextNoteId: note.id,
                  });
                }}
                onDoubleClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();

                  if (canEdit && !canvasPanActive && !relationshipToolActive) {
                    setEditingTextNote(note);
                    setSelectedTextNoteId(note.id);
                  }
                }}
                onPointerDown={(event) => {
                  if (event.button !== 0) {
                    return;
                  }

                  if (!canEdit || canvasPanActive || relationshipToolActive) {
                    return;
                  }

                  event.preventDefault();
                  event.stopPropagation();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  textNoteDragState.current = {
                    textNoteId: note.id,
                    startClientX: event.clientX,
                    startClientY: event.clientY,
                    startX: position.x,
                    startY: position.y,
                    moved: false,
                  };
                }}
                onPointerMove={(event) => {
                  const current = textNoteDragState.current;
                  if (!current || current.textNoteId !== note.id) {
                    return;
                  }

                  event.preventDefault();
                  event.stopPropagation();
                  const nextX = Math.max(24, current.startX + event.clientX - current.startClientX);
                  const nextY = Math.max(24, current.startY + event.clientY - current.startClientY);
                  current.moved =
                    current.moved || Math.abs(nextX - current.startX) > 2 || Math.abs(nextY - current.startY) > 2;
                  setTextNotePositions((previous) => ({
                    ...previous,
                    [note.id]: {
                      x: nextX,
                      y: nextY,
                    },
                  }));
                }}
                onPointerUp={(event) => {
                  const current = textNoteDragState.current;
                  if (!current || current.textNoteId !== note.id) {
                    return;
                  }

                  event.preventDefault();
                  event.stopPropagation();
                  const nextX = Math.max(24, current.startX + event.clientX - current.startClientX);
                  const nextY = Math.max(24, current.startY + event.clientY - current.startClientY);
                  textNoteDragState.current = null;
                  setSelectedTextNoteId(note.id);
                  clearProjectTableSelectionForCanvasSelection({
                    nextSelectedTextNoteId: note.id,
                  });

                  if (current.moved) {
                    saveTextNotePosition(note.id, nextX, nextY);
                  }
                }}
                style={{
                  fontSize: note.fontSize,
                  height: position.height,
                  left: Math.max(24, position.x),
                  lineHeight: 1.45,
                  minHeight: 48,
                  minWidth: 120,
                  top: Math.max(24, position.y),
                  width: position.width,
                }}
              >
                <p className="line-clamp-4 whitespace-pre-wrap break-words">{note.content}</p>
                {canEdit && !canvasPanActive && !relationshipToolActive ? (
                  <button
                    aria-label={`${note.content} 텍스트 크기 조절`}
                    className="group absolute bottom-0 right-0 z-10 size-7 cursor-nwse-resize rounded-br-md"
                    data-canvas-text-note-resize-handle
                    title="텍스트 크기 조절"
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                    onPointerCancel={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      textNoteResizeState.current = null;
                    }}
                    onPointerDown={(event) => {
                      if (event.button !== 0) {
                        return;
                      }

                      event.preventDefault();
                      event.stopPropagation();

                      event.currentTarget.setPointerCapture(event.pointerId);
                      textNoteResizeState.current = {
                        textNoteId: note.id,
                        startClientX: event.clientX,
                        startClientY: event.clientY,
                        startHeight: position.height,
                        startWidth: position.width,
                      };
                    }}
                    onPointerMove={(event) => {
                      const current = textNoteResizeState.current;

                      if (!current || current.textNoteId !== note.id) {
                        return;
                      }

                      event.preventDefault();
                      event.stopPropagation();
                      const nextSize = getNextTextNoteSize({
                        deltaX: event.clientX - current.startClientX,
                        deltaY: event.clientY - current.startClientY,
                        startHeight: current.startHeight,
                        startWidth: current.startWidth,
                      });
                      setTextNoteSizes((previous) => ({
                        ...previous,
                        [note.id]: nextSize,
                      }));
                    }}
                    onPointerUp={(event) => {
                      const current = textNoteResizeState.current;

                      if (!current || current.textNoteId !== note.id) {
                        return;
                      }

                      event.preventDefault();
                      event.stopPropagation();
                      const nextSize = getNextTextNoteSize({
                        deltaX: event.clientX - current.startClientX,
                        deltaY: event.clientY - current.startClientY,
                        startHeight: current.startHeight,
                        startWidth: current.startWidth,
                      });
                      textNoteResizeState.current = null;
                      setTextNoteSizes((previous) => ({
                        ...previous,
                        [note.id]: nextSize,
                      }));
                      saveTextNoteSize(note.id, nextSize.width, nextSize.height);
                    }}
                  >
                    <span
                      className="absolute bottom-1 right-1 size-3 border-r-2 border-b-2 border-border transition-colors group-hover:border-accent"
                      aria-hidden
                    />
                  </button>
                ) : null}
              </div>
            );
          })}
          {canvasDiagram.tables.map((table) => {
            const position = tablePositions[table.id] ?? {
              height: Math.max(table.height, getRenderedTableHeight(table)),
              x: table.positionX,
              y: table.positionY,
              width: table.width,
            };
            const visibleColumnCount = getVisibleTableColumnCount({
              columnCount: table.columns.length,
              nodeHeight: position.height,
            });
            const minimumResizeHeight = getMinimumTableNodeHeight({
              columnCount: table.columns.length,
            });
            const minimumResizeWidth = getDisplayModeMinimumTableNodeWidth(displayMode);
            const fullColumnHeight = getFullTableColumnHeight(table);
            const maximumResizeHeight = getMaximumTableNodeHeight({
              columnCount: table.columns.length,
            });
            const isDeletingTable = deletingTableIds.has(table.id);
            const tableNameParts = getDiagramTableNameParts(table, displayMode);

            return (
              <div
                aria-busy={isDeletingTable}
                aria-label={isDeletingTable ? "테이블 삭제 중" : undefined}
                className={`absolute block overflow-hidden rounded-md border bg-surface text-left shadow-sm ${
                  pendingRelationshipStart?.tableId === table.id
                    ? "border-accent ring-2 ring-accent-muted"
                    : selectedCanvasTableIds.has(table.id)
                      ? "border-accent ring-2 ring-accent-muted"
                      : relationshipToolActive
                        ? "border-border-subtle ring-1 ring-transparent hover:border-accent hover:ring-accent-muted"
                        : "border-border-subtle"
                } ${canEdit && !canvasPanActive && !relationshipToolActive ? "cursor-grab active:cursor-grabbing" : ""} ${
                  relationshipToolActive ? "cursor-crosshair" : ""
                }`}
                data-canvas-table-node
                key={table.id}
                onClick={(event) => {
                  if (!relationshipToolActive) {
                    return;
                  }

                  event.preventDefault();
                  event.stopPropagation();
                  selectRelationshipTable(table);
                }}
                onDoubleClick={(event) => handleTableDoubleClick(table.id, event)}
                onPointerDown={(event) => {
                  if (event.button !== 0) {
                    return;
                  }

                  if (!canEdit || canvasPanActive || relationshipToolActive) {
                    return;
                  }

                  event.currentTarget.setPointerCapture(event.pointerId);
                  const dragTargetIds = getTableDragTargetIds(table.id);
                  dragState.current = {
                    tableId: table.id,
                    startClientX: event.clientX,
                    startClientY: event.clientY,
                    startTablePositions: getTableDragStartPositions(dragTargetIds),
                    moved: false,
                  };
                }}
                onPointerMove={(event) => {
                  const current = dragState.current;
                  if (!current || current.tableId !== table.id) {
                    return;
                  }

                  const positionUpdates = getDraggedTablePositionUpdates(current, event);
                  const draggedTablePosition = positionUpdates.find(([tableId]) => tableId === table.id)?.[1];

                  if (!draggedTablePosition) {
                    return;
                  }

                  current.moved =
                    current.moved
                    || Math.abs(draggedTablePosition.x - current.startTablePositions[table.id].x) > 2
                    || Math.abs(draggedTablePosition.y - current.startTablePositions[table.id].y) > 2;
                  setPositions((previous) => ({
                    ...previous,
                    ...Object.fromEntries(positionUpdates),
                  }));
                }}
                onPointerUp={(event) => {
                  const current = dragState.current;
                  if (!current || current.tableId !== table.id) {
                    return;
                  }

                  const positionUpdates = getDraggedTablePositionUpdates(current, event);
                  dragState.current = null;

                  if (current.moved) {
                    saveTablePositions(
                      positionUpdates,
                      createLayoutSnapshot(
                        Object.fromEntries(
                          Object.entries(current.startTablePositions).map(([tableId, startPosition]) => [
                            tableId,
                            {
                              positionX: Math.max(24, Math.round(startPosition.x)),
                              positionY: Math.max(24, Math.round(startPosition.y)),
                            },
                          ]),
                        ),
                      ),
                      createLayoutSnapshot(
                        Object.fromEntries(
                          positionUpdates.map(([tableId, nextPosition]) => [
                            tableId,
                            {
                              positionX: Math.max(24, Math.round(nextPosition.x)),
                              positionY: Math.max(24, Math.round(nextPosition.y)),
                            },
                          ]),
                        ),
                      ),
                    );
                    return;
                  }

                  if (relationshipToolActive) {
                    selectRelationshipTable(table);
                    return;
                  }

                  selectCanvasTable(table.id, event);
                }}
                style={{
                  height: position.height,
                  left: Math.max(24, position.x),
                  top: Math.max(24, position.y),
                  width: position.width,
                }}
              >
                {isDeletingTable ? (
                  <style>
                    {`
                      @keyframes weberd-table-delete-progress {
                        0% { transform: translate3d(-140%, 0, 0); }
                        100% { transform: translate3d(240%, 0, 0); }
                      }
                    `}
                  </style>
                ) : null}
                <div
                  className="flex items-baseline gap-1.5 border-b border-border-subtle bg-surface-muted px-2.5 py-1.5"
                  data-canvas-table-header
                  title={
                    tableNameParts.secondary
                      ? `${tableNameParts.primary} (${tableNameParts.secondary})`
                      : tableNameParts.primary
                  }
                  onDoubleClick={(event) => openTableTabFromDoubleClick(table.id, event)}
                  onPointerDown={(event) => {
                    if (event.detail > 1) {
                      event.stopPropagation();
                    }
                  }}
                >
                  <p className="min-w-0 truncate text-[13px] font-bold leading-5 text-text-primary">{tableNameParts.primary}</p>
                  {tableNameParts.secondary ? (
                    <p className="min-w-0 shrink truncate text-[11px] font-medium leading-4 text-text-muted">{tableNameParts.secondary}</p>
                  ) : null}
                </div>
                <div className="divide-y divide-border-subtle">
                  {table.columns.slice(0, visibleColumnCount).map((column) => {
                    const columnConstraintLabel = getDiagramColumnConstraintLabel(column);
                    const columnNameParts = getDiagramColumnNameParts(column, displayMode);

                    return (
                      <div
                        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 px-2.5 py-1"
                        data-canvas-column-row
                        data-column-id={column.id}
                        key={column.id}
                        onDoubleClick={(event) => openColumnTabFromDoubleClick(table.id, column.id, event)}
                        onPointerDown={(event) => {
                          if (event.detail > 1) {
                            event.stopPropagation();
                          }
                        }}
                      >
                        <span className="relative inline-flex size-4 items-center justify-center">
                          {columnConstraintLabel ? (
                            <button
                              aria-label={`${column.name} 제약조건 관계 보기`}
                              className="inline-flex size-4 items-center justify-center rounded text-draft-gold hover:bg-[var(--draft-gold-bg)]"
                              data-canvas-constraint-trigger
                              onDoubleClick={(event) => openRelationshipsTabFromDoubleClick(table.id, event)}
                              onPointerDown={(event) => event.stopPropagation()}
                              type="button"
                            >
                              <KeyRound size={12} aria-hidden />
                            </button>
                          ) : null}
                          {column.notNull ? (
                            <span
                              aria-label={`${column.name} 필수값`}
                              className={
                                columnConstraintLabel
                                  ? "absolute -right-1 -top-1 inline-flex size-2.5 items-center justify-center rounded-full bg-surface text-accent"
                                  : "inline-flex size-4 items-center justify-center text-accent"
                              }
                              role="img"
                              title="필수값"
                            >
                              <Asterisk size={columnConstraintLabel ? 8 : 10} strokeWidth={2.4} aria-hidden />
                            </span>
                          ) : null}
                        </span>
                        <span className="min-w-0" title={columnNameParts.title}>
                          <span className="block truncate font-mono text-[11px] font-medium">{columnNameParts.primary}</span>
                        </span>
                        <span className="truncate font-mono text-[11px] text-text-muted">{formatDiagramColumnType(column)}</span>
                      </div>
                    );
                  })}
                  {table.columns.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-text-muted">컬럼이 없습니다.</div>
                  ) : null}
                  {visibleColumnCount < table.columns.length ? (
                    <div className="px-3 py-1.5 text-[11px] text-text-muted">+{table.columns.length - visibleColumnCount}개 컬럼</div>
                  ) : null}
                </div>
                {isDeletingTable ? (
                  <span
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-red-100"
                    data-canvas-table-delete-progress
                    aria-hidden
                  >
                    <span
                      className="absolute inset-y-0 left-0 w-[56%] origin-left rounded-full"
                      style={{
                        animation: "weberd-table-delete-progress 1.1s linear infinite",
                        background:
                          "linear-gradient(90deg, transparent 0%, rgb(220 38 38) 22%, rgb(220 38 38) 78%, transparent 100%)",
                        transform: "translate3d(-140%, 0, 0)",
                        willChange: "transform",
                      }}
                    />
                  </span>
                ) : null}
                {canResizeTables && !canvasPanActive && !relationshipToolActive ? (
                  <button
                    aria-label={`${table.displayName || table.name} 테이블 크기 조절`}
                    className="group absolute bottom-0 right-0 z-10 size-7 cursor-nwse-resize rounded-br-md"
                    data-canvas-resize-handle
                    title="테이블 크기 조절 / 더블클릭으로 컬럼 높이에 맞추기"
                    type="button"
                    onDoubleClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      fitTableHeightToColumns(table.id, position.width, position.height, fullColumnHeight, minimumResizeHeight);
                    }}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                    onPointerCancel={(event) => {
                      event.stopPropagation();
                      resizeState.current = null;
                    }}
                    onPointerDown={(event) => {
                      if (event.button !== 0) {
                        return;
                      }

                      event.preventDefault();
                      event.stopPropagation();

                      if (event.detail > 1) {
                        return;
                      }

                      event.currentTarget.setPointerCapture(event.pointerId);
                      resizeState.current = {
                        tableId: table.id,
                        startClientX: event.clientX,
                        startClientY: event.clientY,
                        startHeight: position.height,
                        startWidth: position.width,
                      };
                    }}
                    onPointerMove={(event) => {
                      const current = resizeState.current;

                      if (!current || current.tableId !== table.id) {
                        return;
                      }

                      event.preventDefault();
                      event.stopPropagation();
                      const nextSize = getNextTableNodeSize({
                        deltaX: event.clientX - current.startClientX,
                        deltaY: event.clientY - current.startClientY,
                        maxHeight: maximumResizeHeight,
                        minHeight: minimumResizeHeight,
                        minWidth: minimumResizeWidth,
                        startHeight: current.startHeight,
                        startWidth: current.startWidth,
                      });
                      setSizes((previous) => ({
                        ...previous,
                        [table.id]: nextSize,
                      }));
                    }}
                    onPointerUp={(event) => {
                      const current = resizeState.current;

                      if (!current || current.tableId !== table.id) {
                        return;
                      }

                      event.preventDefault();
                      event.stopPropagation();
                      const nextSize = getNextTableNodeSize({
                        deltaX: event.clientX - current.startClientX,
                        deltaY: event.clientY - current.startClientY,
                        maxHeight: maximumResizeHeight,
                        minHeight: minimumResizeHeight,
                        minWidth: minimumResizeWidth,
                        startHeight: current.startHeight,
                        startWidth: current.startWidth,
                      });
                      resizeState.current = null;
                      setSizes((previous) => ({
                        ...previous,
                        [table.id]: nextSize,
                      }));
                      saveSize(
                        table.id,
                        nextSize.width,
                        nextSize.height,
                        createLayoutSnapshot({
                          [table.id]: {
                            width: Math.round(current.startWidth),
                            height: Math.round(current.startHeight),
                          },
                        }),
                        createLayoutSnapshot({
                          [table.id]: {
                            width: Math.round(nextSize.width),
                            height: Math.round(nextSize.height),
                          },
                        }),
                      );
                    }}
                  >
                    <span
                      className="absolute bottom-1 right-1 size-3 border-r-2 border-b-2 border-border transition-colors group-hover:border-accent"
                      aria-hidden
                    />
                  </button>
                ) : null}
              </div>
            );
          })}
          {selectedRelationshipRouteOverlay ? (
            <svg
              aria-hidden
              className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
              data-canvas-selected-relationship-route-overlay
            >
              {renderRelationshipRouteHandleElements(
                selectedRelationshipRouteOverlay.relationship,
                selectedRelationshipRouteOverlay.relationshipHandleSegments,
                selectedRelationshipRouteOverlay.source,
                selectedRelationshipRouteOverlay.target,
              )}
            </svg>
          ) : null}
          </div>
          </div>
          {relationshipToolActive ? (
            <div className="pointer-events-none absolute left-4 top-4 z-20 rounded-md border border-border-subtle bg-surface px-3 py-2 text-xs font-semibold text-text-secondary shadow-sm">
              {pendingRelationshipStart
                ? relationshipType === "MANY_TO_ONE"
                  ? "자식 테이블을 선택하세요."
                  : "두 번째 테이블을 선택하세요."
                : relationshipType === "MANY_TO_ONE"
                  ? "부모 테이블을 선택하세요."
                  : "첫 번째 테이블을 선택하세요."}
            </div>
          ) : null}
          {relationshipDialog ? (
            <RelationshipConfirmDialog
              dialog={relationshipDialog}
              onClose={() => {
                setRelationshipDialog(null);
                onSetPendingRelationshipStart?.(null);
              }}
              onCreateManyToMany={createManyToManyRelationship}
              onSubmit={createRelationshipFromDialog}
            />
          ) : null}
          {editingTextNote ? (
            <TextNoteEditor
              note={editingTextNote}
              onClose={() => setEditingTextNote(null)}
              onDelete={() => deleteTextNote(editingTextNote.id)}
              onSave={(content, fontSize) => {
                saveTextNoteContent(editingTextNote.id, content, fontSize);
                setEditingTextNote(null);
              }}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

const fontSizeOptions = [12, 14, 16, 18, 20, 24] as const;
const zoomPresetOptions = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;

function formatZoomPresetLabel(scale: number) {
  return `${Math.round(scale * 100)}%`;
}

function TextNoteEditor({
  note,
  onClose,
  onDelete,
  onSave,
}: {
  note: DiagramTextNote;
  onClose: () => void;
  onDelete: () => void;
  onSave: (content: string, fontSize: number) => void;
}) {
  const [content, setContent] = useState(note.content);
  const [fontSize, setFontSize] = useState(note.fontSize);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/10 px-4 py-6">
      <form
        className="w-full max-w-sm rounded-md border border-border-subtle bg-surface p-3 text-sm shadow-lg"
        onSubmit={(event) => {
          event.preventDefault();
          const nextContent = content.trim();

          if (nextContent.length === 0) {
            return;
          }

          onSave(nextContent, fontSize);
        }}
      >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-text-secondary">텍스트 수정</p>
        <button
          aria-label="텍스트 수정 닫기"
          className="inline-flex size-6 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text-primary"
          type="button"
          onClick={onClose}
        >
          <X size={14} aria-hidden />
        </button>
      </div>
      <label className="block">
        <span className="sr-only">텍스트 내용</span>
        <textarea
          autoFocus
          className="min-h-24 w-full resize-y rounded-md border border-border-subtle bg-surface px-3 py-2 outline-none focus:border-accent"
          maxLength={500}
          value={content}
          onChange={(event) => setContent(event.currentTarget.value)}
        />
      </label>
      <label className="mt-2 flex items-center justify-between gap-2 text-xs font-semibold text-text-secondary">
        폰트 크기
        <select
          className="h-8 rounded-md border border-border-subtle bg-surface px-2 text-sm text-text-primary outline-none focus:border-accent"
          value={fontSize}
          onChange={(event) => setFontSize(Number(event.currentTarget.value))}
        >
          {fontSizeOptions.map((option) => (
            <option value={option} key={option}>
              {option}px
            </option>
          ))}
        </select>
      </label>
      <div className="mt-3 grid grid-cols-[auto_1fr_1fr] gap-2">
        <button
          className="inline-flex h-8 items-center justify-center rounded-md border border-[var(--danger-border)] bg-surface px-2 text-xs font-semibold text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"
          type="button"
          onClick={onDelete}
        >
          삭제
        </button>
        <button
          className="inline-flex h-8 items-center justify-center rounded-md border border-border-subtle bg-surface px-2 text-xs font-semibold text-text-secondary hover:bg-surface-muted"
          type="button"
          onClick={onClose}
        >
          취소
        </button>
        <button
          className="inline-flex h-8 items-center justify-center rounded-md bg-accent px-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={content.trim().length === 0}
          type="submit"
        >
          저장
        </button>
      </div>
      </form>
    </div>
  );
}

function RelationshipConfirmDialog({
  dialog,
  onClose,
  onCreateManyToMany,
  onSubmit,
}: {
  dialog: NonNullable<RelationshipDialogState>;
  onClose: () => void;
  onCreateManyToMany: (firstTable: DiagramTable, secondTable: DiagramTable) => void;
  onSubmit: FormAction;
}) {
  const isManyToMany = dialog.type === "MANY_TO_MANY";
  const parentTable = dialog.firstTable;
  const childTable = dialog.secondTable;
  const draft = buildOneToManyRelationshipDraft({
    parentTable,
    childTable,
  });
  const defaultChildColumnValue = draft.foreignKeyColumnId ?? "__create__";

  function submitRelationshipForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4" role="presentation">
      <div
        aria-modal="true"
        className="w-full max-w-lg overflow-hidden rounded-lg border border-border-subtle bg-surface shadow-xl"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">
              {getRelationshipCardinalityLabel(dialog.type)} 관계 생성
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {isManyToMany
                ? `${dialog.firstTable.displayName || dialog.firstTable.name} ↔ ${
                    dialog.secondTable.displayName || dialog.secondTable.name
                  } 조인 테이블을 생성합니다.`
                : `${parentTable.displayName || parentTable.name} → ${childTable.displayName || childTable.name}`}
            </p>
          </div>
          <button
            aria-label="관계 생성 창 닫기"
            className="rounded-md p-1 text-text-muted hover:bg-surface-muted"
            type="button"
            onClick={onClose}
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        {isManyToMany ? (
          <div className="space-y-4 px-5 py-5">
            <RelationshipDirectionPreview
              firstLabel="첫 번째 선택"
              firstTable={dialog.firstTable}
              secondLabel="두 번째 선택"
              secondTable={dialog.secondTable}
            />
            <div className="rounded-md border border-border-subtle bg-surface-muted px-3 py-3 text-sm text-text-secondary">
              조인 테이블, FK 컬럼 2개, 복합 PK, `1:N` 관계선 2개를 함께 생성합니다.
            </div>
            <div className="flex justify-end gap-2">
              <button
                className="inline-flex h-9 items-center rounded-md border border-border-subtle bg-surface px-3 text-sm font-semibold text-text-secondary hover:bg-surface-muted"
                type="button"
                onClick={onClose}
              >
                취소
              </button>
              <button
                className="inline-flex h-9 items-center rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700"
                type="button"
                onClick={() => onCreateManyToMany(dialog.firstTable, dialog.secondTable)}
              >
                조인 테이블 생성
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submitRelationshipForm} className="space-y-4 px-5 py-5">
            <input name="relationshipType" type="hidden" value={dialog.type} />
            <input name="referencedTableId" type="hidden" value={parentTable.id} />
            <input name="foreignKeyTableId" type="hidden" value={childTable.id} />
            <input name="newForeignKeyColumnName" type="hidden" value={draft.suggestedForeignKeyName} />
            <input name="newForeignKeyColumnType" type="hidden" value={draft.suggestedForeignKeyType} />
            <RelationshipDirectionPreview
              firstLabel={dialog.type === "MANY_TO_ONE" ? "첫 번째 선택 · 부모 테이블" : "첫 번째 선택 · 기준 테이블"}
              firstTable={parentTable}
              secondLabel={dialog.type === "MANY_TO_ONE" ? "두 번째 선택 · 자식/FK 테이블" : "두 번째 선택 · FK 보유 테이블"}
              secondTable={childTable}
            />

            <label className="block">
              <span className="text-sm font-semibold">부모 PK 컬럼</span>
              <select
                className="mt-2 h-10 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm"
                name="referencedColumnId"
                required
                defaultValue={draft.referencedColumnId ?? ""}
              >
                {parentTable.columns.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.name} · {formatDiagramColumnType(column)}
                    {column.isPrimaryKey ? " · PK" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-semibold">자식 FK 컬럼</span>
              <select
                className="mt-2 h-10 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm"
                name="foreignKeyColumnId"
                required
                defaultValue={defaultChildColumnValue}
              >
                {childTable.columns.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.name} · {formatDiagramColumnType(column)}
                    {column.isPrimaryKey ? " · PK" : ""}
                  </option>
                ))}
                <option value="__create__">
                  새 FK 생성 · {draft.suggestedForeignKeyName} {draft.suggestedForeignKeyType}
                </option>
              </select>
            </label>

            {dialog.type === "ONE_TO_ONE" ? (
              <label className="flex gap-2 rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-2 text-xs text-[var(--warning-text)]">
                <input className="mt-0.5" defaultChecked name="createUniqueConstraint" type="checkbox" />
                <span>FK 컬럼에 UK 제약조건도 함께 생성합니다.</span>
              </label>
            ) : null}

            <div className="flex justify-end gap-2">
              <button
                className="inline-flex h-9 items-center rounded-md border border-border-subtle bg-surface px-3 text-sm font-semibold text-text-secondary hover:bg-surface-muted"
                type="button"
                onClick={onClose}
              >
                취소
              </button>
              <button
                className="inline-flex h-9 items-center rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700"
                type="submit"
              >
                생성
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function RelationshipDirectionPreview({
  firstLabel,
  firstTable,
  secondLabel,
  secondTable,
}: {
  firstLabel: string;
  firstTable: DiagramTable;
  secondLabel: string;
  secondTable: DiagramTable;
}) {
  return (
    <div className="grid gap-2 rounded-md border border-border-subtle bg-surface-muted/60 p-3 text-xs text-text-secondary sm:grid-cols-[1fr_auto_1fr] sm:items-center">
      <RelationshipDirectionCard label={firstLabel} table={firstTable} />
      <span className="hidden text-text-muted sm:inline">→</span>
      <RelationshipDirectionCard label={secondLabel} table={secondTable} />
    </div>
  );
}

function RelationshipDirectionCard({ label, table }: { label: string; table: DiagramTable }) {
  return (
    <div className="min-w-0 rounded border border-border-subtle bg-surface px-2 py-2">
      <p className="text-[11px] font-semibold text-text-muted">{label}</p>
      <p className="mt-1 truncate font-mono text-xs font-semibold text-text-primary">{table.name}</p>
      {table.displayName ? <p className="mt-0.5 truncate text-[11px] text-text-secondary">{table.displayName}</p> : null}
    </div>
  );
}

export function DiagramMiniMap({
  canvasScale,
  miniMapSize,
  onMoveViewport,
  onResize,
  onSelectZoomPreset,
  onToggleCollapse,
  scrollMetrics,
  selectedTableId,
  tablePositions,
  tables,
  zoomPercentText,
}: {
  canvasScale: number;
  miniMapSize: MiniMapSize;
  onMoveViewport?: (scroll: { left: number; top: number }) => void;
  onResize?: (size: MiniMapSize) => void;
  onSelectZoomPreset?: (scale: number) => void;
  onToggleCollapse?: () => void;
  scrollMetrics?: MiniMapScrollMetrics | null;
  selectedTableId?: string;
  tablePositions: Record<string, { x: number; y: number; width?: number; height?: number }>;
  tables: DiagramTable[];
  zoomPercentText: string;
}) {
  const [isZoomPresetMenuOpen, setIsZoomPresetMenuOpen] = useState(false);
  const tableBounds = getMiniMapBounds(Object.values(tablePositions));
  const bounds = scrollMetrics
    ? getMiniMapContentBounds({
        canvasScale,
        scrollHeight: scrollMetrics.scrollHeight,
        scrollWidth: scrollMetrics.scrollWidth,
      })
    : tableBounds;
  const width = miniMapSize.width;
  const height = miniMapSize.height;
  const miniMapScale = Math.min(width / bounds.width, height / bounds.height);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomPresetMenuRef = useRef<HTMLSpanElement | null>(null);
  const viewportDragOffset = useRef<{ x: number; y: number } | null>(null);
  const resizeState = useRef<{ startHeight: number; startWidth: number; startX: number; startY: number } | null>(null);
  const viewport = scrollMetrics
    ? getMiniMapViewportRect({
        ...scrollMetrics,
        bounds,
        canvasScale,
        miniMapHeight: height,
        miniMapWidth: width,
      })
    : null;
  function miniX(x: number) {
    return (x - bounds.minX) * miniMapScale;
  }

  function miniY(y: number) {
    return (y - bounds.minY) * miniMapScale;
  }

  function getMiniMapPoint(event: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;

    if (!svg) {
      return null;
    }

    const rect = svg.getBoundingClientRect();

    return {
      x: ((event.clientX - rect.left) / rect.width) * width,
      y: ((event.clientY - rect.top) / rect.height) * height,
    };
  }

  function moveViewportToPoint(point: { x: number; y: number }) {
    if (!scrollMetrics || !onMoveViewport) {
      return;
    }

    const offset = viewportDragOffset.current;
    const centeredPoint =
      viewport && offset
        ? {
            x: point.x - offset.x + viewport.width / 2,
            y: point.y - offset.y + viewport.height / 2,
          }
        : point;

    onMoveViewport(
      getCanvasScrollForMiniMapPoint({
        ...scrollMetrics,
        bounds,
        canvasScale,
        miniMapHeight: height,
        miniMapWidth: width,
        pointX: centeredPoint.x,
        pointY: centeredPoint.y,
      }),
    );
  }

  function handleMiniMapPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (!viewport || !onMoveViewport) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);

    const point = getMiniMapPoint(event);

    if (!point) {
      return;
    }

    const isInsideViewport =
      point.x >= viewport.x
      && point.x <= viewport.x + viewport.width
      && point.y >= viewport.y
      && point.y <= viewport.y + viewport.height;
    viewportDragOffset.current = isInsideViewport
      ? {
          x: point.x - viewport.x,
          y: point.y - viewport.y,
        }
      : null;
    moveViewportToPoint(point);
  }

  function handleMiniMapPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (!viewportDragOffset.current) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const point = getMiniMapPoint(event);

    if (point) {
      moveViewportToPoint(point);
    }
  }

  function handleMiniMapPointerEnd(event: React.PointerEvent<SVGSVGElement>) {
    event.stopPropagation();
    viewportDragOffset.current = null;
  }

  function handleResizePointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (!onResize) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeState.current = {
      startHeight: height,
      startWidth: width,
      startX: event.clientX,
      startY: event.clientY,
    };
  }

  function handleResizePointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    if (!resizeState.current || !onResize) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    onResize(
      getNextMiniMapSize({
        deltaX: event.clientX - resizeState.current.startX,
        deltaY: event.clientY - resizeState.current.startY,
        startHeight: resizeState.current.startHeight,
        startWidth: resizeState.current.startWidth,
      }),
    );
  }

  function handleResizePointerEnd(event: React.PointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    resizeState.current = null;
  }

  function selectZoomPreset(preset: number) {
    onSelectZoomPreset?.(preset);
    setIsZoomPresetMenuOpen(false);
  }

  useEffect(() => {
    if (!isZoomPresetMenuOpen) {
      return;
    }

    function closeZoomPresetMenu(event: MouseEvent) {
      const target = event.target;

      if (target instanceof Node && zoomPresetMenuRef.current?.contains(target)) {
        return;
      }

      setIsZoomPresetMenuOpen(false);
    }

    function closeZoomPresetMenuOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsZoomPresetMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", closeZoomPresetMenu);
    document.addEventListener("keydown", closeZoomPresetMenuOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeZoomPresetMenu);
      document.removeEventListener("keydown", closeZoomPresetMenuOnEscape);
    };
  }, [isZoomPresetMenuOpen]);

  return (
    <div
      className="relative rounded-md border border-border-subtle bg-surface p-2 shadow-sm"
      style={{
        width: width + 16,
      }}
    >
      {onResize ? (
        <button
          aria-label="미니맵 크기 조절"
          className="group absolute left-0 top-0 z-10 size-7 cursor-nwse-resize rounded-tl-md"
          title="미니맵 크기 조절"
          type="button"
          onPointerCancel={handleResizePointerEnd}
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerEnd}
        >
          <span
            className="absolute left-1 top-1 size-3 border-l-2 border-t-2 border-border transition-colors group-hover:border-accent"
            aria-hidden
          />
        </button>
      ) : null}
      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-text-secondary">
        <span
          aria-label="미니맵"
          className="inline-flex size-6 items-center justify-center rounded-md text-text-muted"
          title="미니맵"
        >
          <MapIcon size={14} aria-hidden />
        </span>
        {onToggleCollapse ? (
          <span className="inline-flex items-center gap-1">
            <span className="relative" ref={zoomPresetMenuRef}>
              <button
                aria-label="확대 배율 선택"
                aria-expanded={isZoomPresetMenuOpen}
                aria-haspopup="menu"
                className="min-w-8 rounded-sm px-1 text-right text-[11px] font-semibold text-text-muted hover:bg-surface-muted hover:text-text-primary"
                title="확대 배율 선택"
                type="button"
                onClick={() => setIsZoomPresetMenuOpen((current) => !current)}
              >
                {zoomPercentText}
              </button>
              {isZoomPresetMenuOpen ? (
                <div
                  className="absolute bottom-[calc(100%+0.25rem)] right-0 z-30 grid min-w-20 gap-0.5 rounded-md border border-border-subtle bg-surface p-1 text-[11px] shadow-lg"
                  role="menu"
                >
                  {zoomPresetOptions.map((preset) => {
                    const selected = Math.abs(canvasScale - preset) < 0.005;

                    return (
                      <button
                        aria-checked={selected}
                        className={`rounded-sm px-2 py-1 text-right font-semibold ${
                          selected
                            ? "bg-accent-muted text-accent"
                            : "text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                        }`}
                        key={preset}
                        role="menuitemradio"
                        type="button"
                        onClick={() => selectZoomPreset(preset)}
                      >
                        {formatZoomPresetLabel(preset)}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </span>
            <button
              aria-label="미니맵 접기"
              className="inline-flex size-6 items-center justify-center rounded-md text-text-secondary hover:bg-surface-muted hover:text-text-primary"
              title="미니맵 접기"
              type="button"
              onClick={onToggleCollapse}
            >
              <ChevronDown size={14} aria-hidden />
            </button>
          </span>
        ) : null}
      </div>
      <svg
        ref={svgRef}
        className="block w-full cursor-pointer touch-none rounded bg-surface-muted"
        role="img"
        aria-label="ERD 미니맵"
        style={{
          height,
        }}
        viewBox={`0 0 ${width} ${height}`}
        onPointerCancel={handleMiniMapPointerEnd}
        onPointerDown={handleMiniMapPointerDown}
        onPointerMove={handleMiniMapPointerMove}
        onPointerUp={handleMiniMapPointerEnd}
      >
        {tables.map((table) => {
          const position = tablePositions[table.id];

          if (!position) {
            return null;
          }

          return (
            <rect
              fill={selectedTableId === table.id ? "var(--accent)" : "var(--accent-muted)"}
              height={Math.max(4, (position.height ?? tableNodeHeight) * miniMapScale)}
              key={table.id}
              rx={2}
              stroke={selectedTableId === table.id ? "var(--accent)" : "var(--border)"}
              width={Math.max(8, (position.width ?? tableNodeWidth) * miniMapScale)}
              x={miniX(position.x)}
              y={miniY(position.y)}
            />
          );
        })}
        {viewport ? (
          <rect
            aria-label="현재 캔버스 보기 영역"
            fill="var(--accent)"
            fillOpacity={0.12}
            height={viewport.height}
            pointerEvents="all"
            rx={2}
            stroke="white"
            strokeWidth={2}
            style={{
              filter: "drop-shadow(0 1px 2px rgb(15 23 42 / 0.35))",
            }}
            width={viewport.width}
            x={viewport.x}
            y={viewport.y}
          />
        ) : null}
        {viewport ? (
          <rect
            fill="none"
            height={viewport.height}
            pointerEvents="none"
            rx={2}
            stroke="var(--accent)"
            strokeWidth={1}
            width={viewport.width}
            x={viewport.x}
            y={viewport.y}
          />
        ) : null}
      </svg>
    </div>
  );
}
