"use client";

import {
  AlignHorizontalJustifyCenter,
  ChevronRight,
  ChevronUp,
  Database,
  FolderPlus,
  GitBranch,
  Hand,
  Map as MapIcon,
  MousePointer2,
  Redo2,
  Tag,
  Type as TypeIcon,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RelationshipRouteWaypoints } from "@/features/projects/canvas/orthogonal-relationship-route";
import {
  getCanvasPanTrigger,
  getNextCanvasPanScrollPosition,
  isMiddleMouseCanvasPanEvent,
  isPointerInsideViewportContent,
  type CanvasPanTrigger,
} from "@/features/projects/canvas-pan.mjs";
import type {
  PendingRelationshipRouteChange,
  PendingTableLayoutChange,
  PendingTextNoteLayoutChange,
} from "@/features/projects/canvas-pending-changes";
import { DiagramCanvas, DiagramMiniMap, type DiagramLayoutSnapshot } from "@/features/projects/diagram-canvas";
import {
  defaultMiniMapHeight,
  defaultMiniMapWidth,
  getResponsiveMiniMapSize,
} from "@/features/projects/diagram-canvas-view.mjs";
import {
  getRelationshipCardinalityLabel,
  getRelationshipIconPattern,
} from "@/features/projects/relationship-cardinality.mjs";
import { CanvasLoadingOverlay, CanvasSkeleton } from "@/features/projects/project-loading-states";
import { CurrentFolderPresencePanel, type ProjectPresenceParticipant } from "@/features/projects/project-presence";
import { ProjectSidebarToggleButton } from "@/features/projects/project-sidebar-toggle-button";
import { toggleProjectWorkspaceFullscreen } from "@/features/projects/project-sidebar-collapse.mjs";
import { TableManagementLayer } from "@/features/projects/table-management-layer";
import type {
  TableManagementAction,
  TableManagementColumnData,
  TableManagementConstraintData,
  TableManagementData,
  TableManagementTableDetails,
  TableManagementTabKey,
} from "@/features/table-management/table-management-types";
import type { ProjectDbmsType } from "@/lib/dbms/column-types";

const ZOOM_STEP = 0.15;
const ZOOM_MIN = 0.25;
const ZOOM_MAX = 2.0;
const WHEEL_ZOOM_SENSITIVITY = 0.0025;
const relationshipOptions: RelationshipType[] = ["ONE_TO_ONE", "MANY_TO_ONE", "MANY_TO_MANY"];
const relationshipOptionDescriptions: Record<RelationshipType, string> = {
  MANY_TO_MANY: "양쪽 테이블이 여러 행으로 연결되는 관계를 생성합니다.",
  MANY_TO_ONE: "부모 테이블 한 행에 자식 테이블 여러 행을 연결합니다.",
  ONE_TO_ONE: "양쪽 테이블이 한 행씩 연결되는 관계를 생성합니다.",
};
// 클릭 후 버튼에 남은 포커스로 툴팁이 고정되지 않도록 마우스 오버 시에만 노출한다.
const canvasToolTooltipClass =
  "pointer-events-none fixed left-2 right-2 top-[6.75rem] z-50 rounded-md border border-border-subtle bg-surface px-3 py-2 text-left opacity-0 shadow-sm transition group-hover:opacity-100 lg:absolute lg:left-full lg:right-auto lg:top-1/2 lg:ml-2 lg:w-64 lg:-translate-y-1/2";
const canvasToolOptionTooltipClass =
  "pointer-events-none fixed left-2 right-2 top-[6.75rem] z-50 rounded-md border border-border-subtle bg-surface px-3 py-2 text-left opacity-0 shadow-sm transition peer-hover:opacity-100 lg:absolute lg:left-full lg:right-auto lg:top-1/2 lg:ml-2 lg:w-56 lg:-translate-y-1/2";
const canvasToolMenuClass =
  "fixed left-2 top-[6.75rem] z-50 flex gap-1 lg:absolute lg:left-full lg:ml-2 lg:mt-0 lg:flex-col";
const canvasToolMenuTopClass = `${canvasToolMenuClass} origin-left motion-safe:animate-[weberd-canvas-tool-menu-side_180ms_cubic-bezier(0.2,0.8,0.2,1)] lg:top-0 lg:bottom-auto`;
const canvasToolMenuBottomClass = `${canvasToolMenuClass} origin-bottom-left motion-safe:animate-[weberd-canvas-tool-menu-up_180ms_cubic-bezier(0.2,0.8,0.2,1)] lg:top-auto lg:bottom-0`;
const canvasToolMenuButtonClass =
  "relative inline-flex h-8 min-h-8 w-8 min-w-8 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary shadow-sm hover:bg-surface-muted hover:text-text-primary";
const activeCanvasToolMenuButtonClass =
  "relative inline-flex h-8 min-h-8 w-8 min-w-8 shrink-0 items-center justify-center rounded-md border border-accent bg-accent-muted text-accent shadow-sm";

function getCanvasZoomStorageKey(projectId: string) {
  return `weberd:project-canvas-zoom:${projectId}`;
}

function getCanvasDisplayModeStorageKey(projectId: string) {
  return `weberd:project-canvas-display-mode:${projectId}`;
}

type ActiveTool = "select" | "pan" | "relationship" | "text";
type CanvasDisplayMode = "logical" | "physical" | "both";
type RelationshipType = "MANY_TO_ONE" | "MANY_TO_MANY" | "ONE_TO_ONE";
type CardinalityIconEnd = "many" | "one";
type FormAction = (formData: FormData) => void | Promise<unknown>;
type MutationAction = (formData: FormData) => void | Promise<unknown>;
type PendingRelationshipStart = {
  tableId: string;
} | null;

type WebKitGestureEvent = Event & {
  clientX: number;
  clientY: number;
  scale: number;
};

type ScrollMetrics = {
  clientHeight: number;
  clientWidth: number;
  scrollHeight: number;
  scrollLeft: number;
  scrollTop: number;
  scrollWidth: number;
};

type DiagramColumn = {
  id: string;
  name: string;
  displayName: string | null;
  type: string;
  length: number | null;
  precision: number | null;
  scale: number | null;
  notNull: boolean;
  isPrimaryKey: boolean;
  isUnique?: boolean;
  isIndexed?: boolean;
};

type DiagramTable = {
  id: string;
  name: string;
  displayName: string | null;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  columns: DiagramColumn[];
};

type DuplicateTableAction = (formData: FormData) => void | Promise<void | { duplicatedTable?: DiagramTable; duplicatedTableId: string }>;

type DiagramRelationship = {
  id: string;
  relationshipType?: RelationshipType;
  foreignKeyTableId: string;
  referencedTableId: string;
  routeBendOffsetX?: number;
  routeBendOffsetY?: number;
  routeSourceOffsetY?: number;
  routeTargetOffsetX?: number;
  routeTargetOffsetY?: number;
  routeTargetCornerOffsetY?: number;
  routeWaypoints?: RelationshipRouteWaypoints | null;
};

type DiagramTextNote = {
  id: string;
  content: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  fontSize: number;
};

type DiagramData = {
  id: string;
  tables: DiagramTable[];
  relationships: DiagramRelationship[];
  textNotes: DiagramTextNote[];
};

type CanvasZoomControllerProps = {
  canEdit: boolean;
  canResizeTables?: boolean;
  diagram: DiagramData | null;
  folderId: string | null;
  projectDbmsType: ProjectDbmsType;
  projectId: string;
  currentFolderEditLock?: ProjectPresenceParticipant | null;
  currentFolderPresence?: ProjectPresenceParticipant[];
  activeDiagramId: string | null;
  selectedTableId?: string;
  selectedRelationshipId?: string;
  onCloseTableManagement: () => void;
  onCreateFolderClick?: () => void;
  onSelectCanvas?: () => void;
  onSelectRelationship?: (relationshipId: string) => void;
  onSelectTable?: (
    tableId: string,
    details?: { columnId?: string; relationshipId?: string; tab?: "table" | "columns" | "relationships" },
  ) => void;
  onRetryCanvasLoad?: () => void;
  onReloadDiagram?: () => void | Promise<void>;
  onReleaseFolderEditLock?: () => void;
  onSelectedTableIdsChange?: (tableIds: string[]) => void;
  tableSelectionRevision?: number;
  onTableColumnsChange?: (
    tableId: string,
    columns: TableManagementColumnData[],
    clickhouseOrderByColumnIds?: string[],
  ) => void;
  onTableConstraintsChange?: (tableId: string, constraints: TableManagementConstraintData[]) => void;
  onTableDetailsChange?: (tableId: string, tableDetails: TableManagementTableDetails) => void;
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
  canvasResetRevision?: number;
  errorMessage?: string;
  tableManagementData: TableManagementData | null;
  tableManagementInitialColumnId?: string;
  tableManagementInitialTab: TableManagementTabKey;
  tableManagementReturnToBasePath: string;
  initialAddingColumn: boolean;
  isCanvasLoading?: boolean;
  isTableManagementLoading?: boolean;
  arrangeDiagramAction: FormAction;
  createTableAction: FormAction;
  createTextNoteAction: MutationAction;
  duplicateTableAction: DuplicateTableAction;
  deleteTableAction: MutationAction;
  deleteTextNoteAction: MutationAction;
  updateTablePositionAction: FormAction;
  updateTablePositionsAction: FormAction;
  updateTextNoteAction: MutationAction;
  updateRelationshipRouteAction: FormAction;
  createColumnsAction: TableManagementAction;
  createRelationshipAction: TableManagementAction;
  deleteConstraintAction: TableManagementAction;
  deleteRelationshipAction: TableManagementAction;
  saveColumnGridAction: TableManagementAction;
  saveConstraintAction: TableManagementAction;
  updateTableAction: TableManagementAction;
};

export function CanvasZoomController({
  canEdit,
  canResizeTables = canEdit,
  diagram,
  folderId,
  projectDbmsType,
  projectId,
  currentFolderEditLock = null,
  currentFolderPresence = [],
  selectedTableId,
  selectedRelationshipId,
  onCloseTableManagement,
  onCreateFolderClick,
  onSelectCanvas,
  onSelectRelationship,
  onSelectTable,
  onRetryCanvasLoad,
  onReloadDiagram,
  onReleaseFolderEditLock,
  onSelectedTableIdsChange,
  tableSelectionRevision = 0,
  onTableColumnsChange,
  onTableConstraintsChange,
  onTableDetailsChange,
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
  canvasResetRevision = 0,
  errorMessage,
  tableManagementData,
  tableManagementInitialColumnId,
  tableManagementInitialTab,
  tableManagementReturnToBasePath,
  initialAddingColumn,
  isCanvasLoading = false,
  isTableManagementLoading = false,
  createTableAction,
  createTextNoteAction,
  duplicateTableAction,
  deleteTableAction,
  deleteTextNoteAction,
  updateTablePositionAction,
  updateTablePositionsAction,
  updateTextNoteAction,
  updateRelationshipRouteAction,
  createColumnsAction,
  createRelationshipAction,
  deleteConstraintAction,
  deleteRelationshipAction,
  saveColumnGridAction,
  saveConstraintAction,
  updateTableAction,
}: CanvasZoomControllerProps) {
  const [scale, setScale] = useState(1);
  const [activeTool, setActiveTool] = useState<ActiveTool>("select");
  const [activeRelationshipType, setActiveRelationshipType] = useState<RelationshipType | null>(null);
  const [displayMode, setDisplayMode] = useState<CanvasDisplayMode>("both");
  const [isRelationshipMenuOpen, setIsRelationshipMenuOpen] = useState(false);
  const [isDisplayModeMenuOpen, setIsDisplayModeMenuOpen] = useState(false);
  const [isRelationshipMutationLoading, setIsRelationshipMutationLoading] = useState(false);
  const [pendingRelationshipStart, setPendingRelationshipStart] = useState<PendingRelationshipStart>(null);
  const [undoStack, setUndoStack] = useState<DiagramLayoutSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<DiagramLayoutSnapshot[]>([]);
  const [optimisticLayoutSnapshot, setOptimisticLayoutSnapshot] = useState<DiagramLayoutSnapshot | null>(null);
  const [layoutHistoryDiagramId, setLayoutHistoryDiagramId] = useState<string | null>(null);
  const [layoutRevision, setLayoutRevision] = useState(0);
  const [isMiddlePanning, setIsMiddlePanning] = useState(false);
  const canvasScrollRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLElement>(null);
  const panState = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    trigger: CanvasPanTrigger;
  } | null>(null);
  const gestureScaleRef = useRef(1);
  const hasLoadedStoredScaleRef = useRef(false);
  const hasLoadedStoredDisplayModeRef = useRef(false);
  const [canvasViewportElement, setCanvasViewportElement] = useState<HTMLDivElement | null>(null);
  const [isMiniMapCollapsed, setIsMiniMapCollapsed] = useState(false);
  const [miniMapSize, setMiniMapSize] = useState({
    height: defaultMiniMapHeight,
    width: defaultMiniMapWidth,
  });
  const [scrollMetrics, setScrollMetrics] = useState<ScrollMetrics | null>(null);
  const zoomPercentText = `${Math.round(scale * 100)}%`;
  const canvasZoomStorageKey = getCanvasZoomStorageKey(projectId);
  const canvasDisplayModeStorageKey = getCanvasDisplayModeStorageKey(projectId);
  const activeLayoutHistoryKey = `${diagram?.id ?? ""}:${canvasResetRevision}`;
  const activeOptimisticLayoutSnapshot =
    layoutHistoryDiagramId === activeLayoutHistoryKey ? optimisticLayoutSnapshot : null;
  const displayDiagram = useMemo(
    () => mergeDiagramLayoutSnapshot(diagram, activeOptimisticLayoutSnapshot),
    [activeOptimisticLayoutSnapshot, diagram],
  );

  useEffect(() => {
    const mobileMiniMapMedia = window.matchMedia("(max-width: 767px)");
    const applyResponsiveMiniMapSize = () => {
      setMiniMapSize(getResponsiveMiniMapSize(mobileMiniMapMedia.matches));
    };

    applyResponsiveMiniMapSize();
    mobileMiniMapMedia.addEventListener("change", applyResponsiveMiniMapSize);

    return () => {
      mobileMiniMapMedia.removeEventListener("change", applyResponsiveMiniMapSize);
    };
  }, []);

  const zoomIn = () => setScale((s) => Math.min(ZOOM_MAX, parseFloat((s + ZOOM_STEP).toFixed(2))));
  const zoomOut = () => setScale((s) => Math.max(ZOOM_MIN, parseFloat((s - ZOOM_STEP).toFixed(2))));
  const setCanvasZoomPreset = (nextScale: number) => {
    setScale(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, nextScale)));
  };
  const getNextWheelScale = (currentScale: number, deltaY: number) => {
    const nextScale = currentScale * Math.exp(-deltaY * WHEEL_ZOOM_SENSITIVITY);

    return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, parseFloat(nextScale.toFixed(3))));
  };
  useEffect(() => {
    let cancelled = false;
    hasLoadedStoredScaleRef.current = false;
    const storedScale = Number(window.localStorage.getItem(canvasZoomStorageKey));
    const nextScale = Number.isFinite(storedScale) && storedScale > 0
      ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, storedScale))
      : 1;

    queueMicrotask(() => {
      if (cancelled) {
        return;
      }

      setScale(nextScale);
      hasLoadedStoredScaleRef.current = true;
    });

    return () => {
      cancelled = true;
    };
  }, [canvasZoomStorageKey]);
  useEffect(() => {
    if (!hasLoadedStoredScaleRef.current) {
      return;
    }

    window.localStorage.setItem(canvasZoomStorageKey, String(scale));
  }, [canvasZoomStorageKey, scale]);
  useEffect(() => {
    let cancelled = false;
    hasLoadedStoredDisplayModeRef.current = false;
    const storedDisplayMode = window.localStorage.getItem(canvasDisplayModeStorageKey);
    const nextDisplayMode = isCanvasDisplayMode(storedDisplayMode) ? storedDisplayMode : "both";

    queueMicrotask(() => {
      if (cancelled) {
        return;
      }

      setDisplayMode(nextDisplayMode);
      hasLoadedStoredDisplayModeRef.current = true;
    });

    return () => {
      cancelled = true;
    };
  }, [canvasDisplayModeStorageKey]);
  useEffect(() => {
    if (!hasLoadedStoredDisplayModeRef.current) {
      return;
    }

    window.localStorage.setItem(canvasDisplayModeStorageKey, displayMode);
  }, [canvasDisplayModeStorageKey, displayMode]);
  const tablePositions =
    displayDiagram?.tables.reduce<Record<string, { x: number; y: number; width: number; height: number }>>((positions, table) => {
      positions[table.id] = {
        height: table.height,
        width: table.width,
        x: table.positionX,
        y: table.positionY,
      };

      return positions;
    }, {}) ?? {};
  const currentLayoutSnapshot = useMemo(
    () => getDiagramLayoutSnapshot(displayDiagram),
    [displayDiagram],
  );
  const tableManagementPresenceWarning = getTableManagementPresenceWarning({
    currentFolderPresence,
    selectedColumnId: tableManagementInitialColumnId,
    table: tableManagementData,
  });
  const canUndoLayout = layoutHistoryDiagramId === activeLayoutHistoryKey && undoStack.length > 0;
  const canRedoLayout = layoutHistoryDiagramId === activeLayoutHistoryKey && redoStack.length > 0;

  function stageLayoutSnapshot(snapshot: DiagramLayoutSnapshot) {
    if (!diagram || !folderId || !canEdit) {
      return;
    }

    // 실행 취소·다시 실행·자동 정렬 결과도 즉시 서버에 보내지 않고 미저장 레이아웃 버퍼에 반영한다.
    onStageTableLayoutChanges?.(
      snapshot.map((table) => ({
        tableId: table.id,
        positionX: Math.max(24, Math.round(table.positionX)),
        positionY: Math.max(24, Math.round(table.positionY)),
        width: Math.round(table.width),
        height: Math.round(table.height),
      })),
    );
  }

  function applyLayoutSnapshot(snapshot: DiagramLayoutSnapshot) {
    setLayoutHistoryDiagramId(activeLayoutHistoryKey);
    setOptimisticLayoutSnapshot(snapshot);
    setLayoutRevision((current) => current + 1);
    stageLayoutSnapshot(snapshot);
  }

  function recordLayoutHistory(before: DiagramLayoutSnapshot, after: DiagramLayoutSnapshot) {
    if (areLayoutSnapshotsEqual(before, after)) {
      return;
    }

    const isSameHistoryScope = layoutHistoryDiagramId === activeLayoutHistoryKey;
    setLayoutHistoryDiagramId(activeLayoutHistoryKey);
    setUndoStack((current) => (isSameHistoryScope ? [...current, before] : [before]));
    setRedoStack([]);
    setOptimisticLayoutSnapshot(after);
  }

  function undoLayoutChange() {
    if (!canUndoLayout) {
      return;
    }

    const previousSnapshot = undoStack.at(-1);

    if (!previousSnapshot) {
      return;
    }

    setUndoStack(undoStack.slice(0, -1));
    setRedoStack([currentLayoutSnapshot, ...redoStack]);
    applyLayoutSnapshot(previousSnapshot);
  }

  function redoLayoutChange() {
    if (!canRedoLayout) {
      return;
    }

    const nextSnapshot = redoStack[0];

    if (!nextSnapshot) {
      return;
    }

    setRedoStack(redoStack.slice(1));
    setUndoStack([...undoStack, currentLayoutSnapshot]);
    applyLayoutSnapshot(nextSnapshot);
  }

  function handleArrangeDiagram() {
    if (!currentLayoutSnapshot.length) {
      return;
    }

    const arrangedLayoutSnapshot = getArrangedLayoutSnapshot(currentLayoutSnapshot);
    recordLayoutHistory(currentLayoutSnapshot, arrangedLayoutSnapshot);
    applyLayoutSnapshot(arrangedLayoutSnapshot);
  }
  const toggleCanvasFullscreen = () => {
    toggleProjectWorkspaceFullscreen();
  };

  const beginCanvasPan = (e: React.PointerEvent<HTMLDivElement>, trigger: CanvasPanTrigger) => {
    const canvas = canvasScrollRef.current;

    if (!canvas) {
      return;
    }

    // 휠 클릭 드래그는 하위 테이블·텍스트·영역 선택 핸들러와 브라우저 기본 동작을 차단한 뒤 화면 이동만 수행한다.
    e.preventDefault();
    if (trigger === "middle") {
      e.stopPropagation();
      setIsMiddlePanning(true);
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 합성 포인터 이벤트 등 포인터 캡처를 지원하지 않는 환경에서도 패닝 상태가 깨지지 않게 무시한다.
    }

    panState.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: canvas.scrollLeft,
      scrollTop: canvas.scrollTop,
      trigger,
    };
  };

  const handlePanStartCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    const canvas = canvasScrollRef.current;

    if (!canvas) {
      return;
    }

    const pointerInsideContent = isPointerInsideViewportContent({
      clientX: e.clientX,
      clientY: e.clientY,
      rect: canvas.getBoundingClientRect(),
      clientWidth: canvas.clientWidth,
      clientHeight: canvas.clientHeight,
    });
    const trigger = getCanvasPanTrigger({
      activeTool,
      button: e.button,
      target: e.target,
      pointerInsideContent,
    });

    // 캡처 단계에서는 휠 클릭(가운데 버튼)만 선점해 테이블·노트 위에서도 도구 전환 없이 화면 이동이 동작하게 한다.
    if (trigger !== "middle") {
      return;
    }

    beginCanvasPan(e, trigger);
  };

  const handleMiddleMouseDownCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    const canvas = canvasScrollRef.current;

    if (!canvas || !isMiddleMouseCanvasPanEvent(e)) {
      return;
    }

    const pointerInsideContent = isPointerInsideViewportContent({
      clientX: e.clientX,
      clientY: e.clientY,
      rect: canvas.getBoundingClientRect(),
      clientWidth: canvas.clientWidth,
      clientHeight: canvas.clientHeight,
    });

    if (!pointerInsideContent) {
      return;
    }

    // 브라우저 기본 가운데 클릭 자동 스크롤(autoscroll) 아이콘이 뜨는 것을 막는다.
    e.preventDefault();
  };

  const handleCanvasAuxClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isMiddleMouseCanvasPanEvent(e)) {
      return;
    }

    // 휠 클릭 종료 시 링크 열기 등 브라우저 보조 클릭 기본 동작이 실행되지 않게 막는다.
    e.preventDefault();
  };

  const handlePanStart = (e: React.PointerEvent<HTMLDivElement>) => {
    const canvas = canvasScrollRef.current;

    if (!canvas || panState.current) {
      return;
    }

    const pointerInsideContent = isPointerInsideViewportContent({
      clientX: e.clientX,
      clientY: e.clientY,
      rect: canvas.getBoundingClientRect(),
      clientWidth: canvas.clientWidth,
      clientHeight: canvas.clientHeight,
    });
    const trigger = getCanvasPanTrigger({
      activeTool,
      button: e.button,
      target: e.target,
      pointerInsideContent,
    });

    if (trigger !== "tool") {
      return;
    }

    beginCanvasPan(e, trigger);
  };

  const handlePanMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const currentPan = panState.current;
    const canvas = canvasScrollRef.current;

    if (!currentPan || currentPan.pointerId !== e.pointerId || !canvas) {
      return;
    }

    if (currentPan.trigger === "tool" && activeTool !== "pan") {
      panState.current = null;
      return;
    }

    if (currentPan.trigger === "middle") {
      e.preventDefault();
    }

    const nextScroll = getNextCanvasPanScrollPosition({
      startX: currentPan.startX,
      startY: currentPan.startY,
      startScrollLeft: currentPan.scrollLeft,
      startScrollTop: currentPan.scrollTop,
      clientX: e.clientX,
      clientY: e.clientY,
    });
    canvas.scrollLeft = nextScroll.scrollLeft;
    canvas.scrollTop = nextScroll.scrollTop;
  };

  const handlePanEnd = (e?: React.PointerEvent<HTMLDivElement>) => {
    const currentPan = panState.current;

    if (!currentPan) {
      return;
    }

    if (e && currentPan.pointerId !== e.pointerId) {
      return;
    }

    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // 이미 포인터 캡처가 해제된 경우에도 종료 정리가 정상 완료되도록 예외를 무시한다.
      }
    }

    panState.current = null;
    if (currentPan.trigger === "middle") {
      setIsMiddlePanning(false);
    }
  };

  const syncScrollMetrics = useCallback(() => {
    const canvas = canvasScrollRef.current;

    if (!canvas) {
      return;
    }

    setScrollMetrics({
      clientHeight: canvas.clientHeight,
      clientWidth: canvas.clientWidth,
      scrollHeight: canvas.scrollHeight,
      scrollLeft: canvas.scrollLeft,
      scrollTop: canvas.scrollTop,
      scrollWidth: canvas.scrollWidth,
    });
  }, []);

  const applyCanvasZoom = useCallback((nextScale: number, clientX: number, clientY: number) => {
    const canvas = canvasScrollRef.current;

    if (!canvas || nextScale === scale) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;
    const contentX = (canvas.scrollLeft + pointerX) / scale;
    const contentY = (canvas.scrollTop + pointerY) / scale;

    setScale(nextScale);
    window.requestAnimationFrame(() => {
      canvas.scrollTo({
        left: Math.max(0, contentX * nextScale - pointerX),
        top: Math.max(0, contentY * nextScale - pointerY),
      });
      syncScrollMetrics();
    });
  }, [scale, syncScrollMetrics]);

  useEffect(() => {
    const canvas = canvasScrollRef.current;

    if (!canvas) {
      return;
    }

    function handleNativeCanvasWheel(event: WheelEvent) {
      if (!(event.ctrlKey || event.metaKey)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const nextScale = getNextWheelScale(scale, event.deltaY);

      applyCanvasZoom(nextScale, event.clientX, event.clientY);
    }

    canvas.addEventListener("wheel", handleNativeCanvasWheel, { capture: true, passive: false });
    return () => {
      canvas.removeEventListener("wheel", handleNativeCanvasWheel, { capture: true });
    };
  }, [applyCanvasZoom, scale]);

  const handleCanvasViewportChange = useCallback(
    (element: HTMLDivElement | null) => {
      canvasScrollRef.current = element;
      setCanvasViewportElement(element);

      if (!element) {
        setScrollMetrics(null);
        return;
      }

      setScrollMetrics({
        clientHeight: element.clientHeight,
        clientWidth: element.clientWidth,
        scrollHeight: element.scrollHeight,
        scrollLeft: element.scrollLeft,
        scrollTop: element.scrollTop,
        scrollWidth: element.scrollWidth,
      });
    },
    [],
  );

  useEffect(() => {
    const canvas = canvasScrollRef.current;

    if (!canvas) {
      return;
    }
    const gestureCanvas = canvas;

    function handleCanvasGestureStart(event: Event) {
      const gestureEvent = event as WebKitGestureEvent;

      event.preventDefault();
      gestureScaleRef.current = gestureEvent.scale || 1;
    }

    function handleCanvasGestureChange(event: Event) {
      const gestureEvent = event as WebKitGestureEvent;

      event.preventDefault();

      if (!gestureEvent.scale || gestureEvent.scale <= 0) {
        return;
      }

      const scaleRatio = gestureEvent.scale / gestureScaleRef.current;
      const nextScale = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, parseFloat((scale * scaleRatio).toFixed(3))));
      gestureScaleRef.current = gestureEvent.scale;
      const rect = gestureCanvas.getBoundingClientRect();
      const pointerX = gestureEvent.clientX - rect.left;
      const pointerY = gestureEvent.clientY - rect.top;
      const contentX = (gestureCanvas.scrollLeft + pointerX) / scale;
      const contentY = (gestureCanvas.scrollTop + pointerY) / scale;

      setScale(nextScale);
      window.requestAnimationFrame(() => {
        gestureCanvas.scrollTo({
          left: Math.max(0, contentX * nextScale - pointerX),
          top: Math.max(0, contentY * nextScale - pointerY),
        });
        syncScrollMetrics();
      });
    }

    gestureCanvas.addEventListener("gesturestart", handleCanvasGestureStart);
    gestureCanvas.addEventListener("gesturechange", handleCanvasGestureChange);

    return () => {
      gestureCanvas.removeEventListener("gesturestart", handleCanvasGestureStart);
      gestureCanvas.removeEventListener("gesturechange", handleCanvasGestureChange);
    };
  }, [scale, syncScrollMetrics]);

  const moveMiniMapViewport = ({ left, top }: { left: number; top: number }) => {
    const canvas = canvasScrollRef.current;

    if (!canvas) {
      return;
    }

    canvas.scrollTo({ left, top });
    syncScrollMetrics();
  };

  const closeToolMenus = () => {
    setIsDisplayModeMenuOpen(false);
    setIsRelationshipMenuOpen(false);
  };

  const selectTool = (tool: ActiveTool, relationshipType?: RelationshipType) => {
    closeToolMenus();

    if (tool !== "relationship") {
      setPendingRelationshipStart(null);
      setActiveRelationshipType(null);
    }

    if (relationshipType) {
      setActiveRelationshipType(relationshipType);
    }

    setActiveTool(tool);
  };

  const runToolbarAction = (action: () => void) => {
    closeToolMenus();
    action();
  };

  useEffect(() => {
    const frame = window.requestAnimationFrame(syncScrollMetrics);

    return () => window.cancelAnimationFrame(frame);
  }, [diagram, scale, syncScrollMetrics]);

  useEffect(() => {
    if (!isDisplayModeMenuOpen && !isRelationshipMenuOpen) {
      return;
    }

    function closeOpenToolMenus(event: PointerEvent) {
      const target = event.target;

      if (target instanceof Element && target.closest("[data-canvas-tool-menu-root]")) {
        return;
      }

      setIsDisplayModeMenuOpen(false);
      setIsRelationshipMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeOpenToolMenus);

    return () => document.removeEventListener("pointerdown", closeOpenToolMenus);
  }, [isDisplayModeMenuOpen, isRelationshipMenuOpen]);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface lg:flex-row">
      <nav
        aria-label="캔버스 도구"
        className="flex gap-2 overflow-x-auto border-b border-border-subtle bg-surface-muted px-2 py-2 lg:min-h-0 lg:flex-col lg:items-center lg:overflow-visible lg:border-b-0 lg:border-r lg:py-3"
        ref={toolbarRef}
      >
        <ProjectSidebarToggleButton className="hidden size-8 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary transition-colors hover:bg-surface hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:inline-flex" />
        <div className="hidden h-px w-full shrink-0 bg-border-subtle lg:block" />
        <ToolButton
          active={activeTool === "select"}
          description="테이블을 선택하거나 드래그해서 위치를 변경합니다."
          icon={<MousePointer2 size={16} aria-hidden />}
          label="선택/편집"
          title="선택/편집 모드"
          onClick={() => selectTool("select")}
        />
        <ToolButton
          active={activeTool === "pan"}
          description="빈 영역을 드래그해서 화면을 이동합니다."
          icon={<Hand size={16} aria-hidden />}
          label="캔버스 이동"
          title="캔버스 이동 모드"
          onClick={() => selectTool("pan")}
        />
        {canEdit && diagram && folderId ? (
          <RelationshipToolMenu
            active={activeTool === "relationship"}
            description="테이블 또는 컬럼 핸들을 선택해 관계를 생성합니다."
          isOpen={isRelationshipMenuOpen}
          relationshipType={activeRelationshipType}
          onSelectRelationshipType={(nextRelationshipType) => selectTool("relationship", nextRelationshipType)}
            onToggle={() => {
              setIsDisplayModeMenuOpen(false);
              setIsRelationshipMenuOpen((current) => !current);
            }}
          />
        ) : null}
        {canEdit && diagram && folderId ? (
          <ToolButton
            active={activeTool === "text"}
            description="캔버스 빈 영역을 클릭해 텍스트를 추가합니다."
            icon={<TypeIcon size={16} aria-hidden />}
            label="텍스트"
            title="텍스트 도구"
            onClick={() => selectTool("text")}
          />
        ) : null}
        <div className="h-8 w-px shrink-0 bg-border-subtle lg:h-px lg:w-full" />
        <ToolButton
          description="이전 배치 상태로 되돌립니다."
          disabled={!canUndoLayout}
          icon={<Undo2 size={16} aria-hidden />}
          label="되돌리기"
          onClick={() => runToolbarAction(undoLayoutChange)}
        />
        <ToolButton
          description="되돌린 배치 상태를 다시 적용합니다."
          disabled={!canRedoLayout}
          icon={<Redo2 size={16} aria-hidden />}
          label="앞으로 돌리기"
          onClick={() => runToolbarAction(redoLayoutChange)}
        />
        <div className="h-8 w-px shrink-0 bg-border-subtle lg:h-px lg:w-full" />
        <ToolButton
          description="캔버스를 단계적으로 확대합니다."
          icon={<ZoomIn size={16} aria-hidden />}
          label="확대"
          onClick={() => runToolbarAction(zoomIn)}
        />
        <ToolButton
          description="캔버스를 단계적으로 축소합니다."
          icon={<ZoomOut size={16} aria-hidden />}
          label="축소"
          onClick={() => runToolbarAction(zoomOut)}
        />
        <ToolButton
          description="좌측 업무 폴더와 캔버스까지 전체 화면으로 전환합니다."
          icon={<FullscreenDiagonalIcon />}
          label="전체 화면"
          onClick={() => runToolbarAction(toggleCanvasFullscreen)}
        />
        <div className="h-8 w-px shrink-0 bg-border-subtle lg:h-px lg:w-full" />
        {canEdit && displayDiagram && folderId ? (
            <ToolButton
              description="테이블을 보기 좋게 자동 배치합니다."
              icon={<AlignHorizontalJustifyCenter size={16} aria-hidden />}
              label="자동 정렬"
              onClick={() => runToolbarAction(handleArrangeDiagram)}
            />
        ) : null}
        <div className="h-8 w-px shrink-0 bg-border-subtle lg:mt-auto lg:h-px lg:w-full" />
        <CanvasDisplayModeButtons
          displayMode={displayMode}
          isOpen={isDisplayModeMenuOpen}
          onSelectDisplayMode={setDisplayMode}
          onToggle={() => {
            setIsRelationshipMenuOpen(false);
            setIsDisplayModeMenuOpen((current) => !current);
          }}
        />
      </nav>

      <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
        {errorMessage ? (
          <div className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">
            <p>{errorMessage}</p>
            {onRetryCanvasLoad ? (
              <button
                className="inline-flex h-8 items-center rounded-md border border-[var(--danger-border)] bg-surface px-2.5 text-xs font-semibold text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"
                type="button"
                onClick={onRetryCanvasLoad}
              >
                다시 불러오기
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="relative min-h-0 flex-1 overflow-hidden">
          <CurrentFolderPresencePanel
            folderEditLock={currentFolderEditLock}
            participants={currentFolderPresence}
            onReleaseFolderEditLock={onReleaseFolderEditLock}
          />
          <div
            ref={handleCanvasViewportChange}
            className={`min-h-0 h-full overflow-auto bg-[linear-gradient(90deg,var(--canvas-grid)_1px,transparent_1px),linear-gradient(180deg,var(--canvas-grid)_1px,transparent_1px)] bg-[size:24px_24px] [scrollbar-gutter:stable] ${
              isMiddlePanning
                ? "cursor-grabbing select-none"
                : activeTool === "pan"
                  ? "cursor-grab active:cursor-grabbing"
                  : ""
            }`}
            onAuxClick={handleCanvasAuxClick}
            onLostPointerCapture={handlePanEnd}
            onMouseDownCapture={handleMiddleMouseDownCapture}
            onPointerCancel={handlePanEnd}
            onPointerDown={handlePanStart}
            onPointerDownCapture={handlePanStartCapture}
            onPointerMove={handlePanMove}
            onPointerUp={handlePanEnd}
            onScroll={syncScrollMetrics}
          >
            {folderId && displayDiagram ? (
              <DiagramCanvas
                canEdit={canEdit}
                canResizeTables={canResizeTables}
                canvasPanActive={activeTool === "pan"}
                canvasViewportElement={canvasViewportElement}
                diagram={displayDiagram}
                folderId={folderId}
                key={`${displayDiagram.id}:${layoutRevision}:${canvasResetRevision}`}
                projectId={projectId}
                displayMode={displayMode}
                scale={scale}
                selectedTableId={selectedTableId}
                selectedRelationshipId={selectedRelationshipId}
                onSelectCanvas={onSelectCanvas}
                onSelectRelationship={onSelectRelationship}
                onSelectTable={onSelectTable}
                onSelectedTableIdsChange={onSelectedTableIdsChange}
                tableSelectionRevision={tableSelectionRevision}
                onCanvasViewportScroll={syncScrollMetrics}
                onLayoutChange={recordLayoutHistory}
                onStageTableLayoutChanges={onStageTableLayoutChanges}
                onStageTextNoteLayoutChange={onStageTextNoteLayoutChange}
                onStageTextNoteContentChange={onStageTextNoteContentChange}
                onStageCreateTextNote={onStageCreateTextNote}
                onStageDeleteTextNote={onStageDeleteTextNote}
                onStageRelationshipRouteChange={onStageRelationshipRouteChange}
                onStageCreateRelationship={onStageCreateRelationship}
                onStageDeleteRelationship={onStageDeleteRelationship}
                onStageCreateTable={onStageCreateTable}
                onStageDuplicateTable={onStageDuplicateTable}
                onStageDeleteTables={onStageDeleteTables}
                relationshipToolActive={activeTool === "relationship"}
                textToolActive={activeTool === "text"}
                relationshipType={activeRelationshipType ?? undefined}
                pendingRelationshipStart={pendingRelationshipStart}
                onCancelRelationship={() => selectTool("select")}
                onCompleteRelationship={() => selectTool("select")}
                onReloadDiagram={onReloadDiagram}
                onRelationshipPendingChange={setIsRelationshipMutationLoading}
                onSetPendingRelationshipStart={setPendingRelationshipStart}
                createTableAction={createTableAction}
                createTextNoteAction={async (formData) => {
                  await createTextNoteAction(formData);
                  await onReloadDiagram?.();
                }}
                duplicateTableAction={duplicateTableAction}
                createRelationshipAction={async (formData) => {
                  await createRelationshipAction(formData);
                }}
                deleteTableAction={deleteTableAction}
                deleteTextNoteAction={async (formData) => {
                  await deleteTextNoteAction(formData);
                  await onReloadDiagram?.();
                }}
                deleteRelationshipAction={async (formData) => {
                  await deleteRelationshipAction(formData);
                }}
                updateRelationshipRouteAction={updateRelationshipRouteAction}
                updateTablePositionAction={updateTablePositionAction}
                updateTablePositionsAction={updateTablePositionsAction}
                updateTextNoteAction={async (formData) => {
                  await updateTextNoteAction(formData);
                  await onReloadDiagram?.();
                }}
              />
            ) : folderId && isCanvasLoading ? (
              <CanvasSkeleton />
            ) : folderId ? (
              <DiagramCanvas
                canEdit={canEdit}
                canResizeTables={canResizeTables}
                canvasViewportElement={canvasViewportElement}
                diagram={null}
                folderId={folderId}
                projectId={projectId}
                displayMode={displayMode}
                createTableAction={createTableAction}
                createTextNoteAction={createTextNoteAction}
                duplicateTableAction={duplicateTableAction}
                createRelationshipAction={async (formData) => {
                  await createRelationshipAction(formData);
                }}
                deleteTableAction={deleteTableAction}
                deleteTextNoteAction={deleteTextNoteAction}
                deleteRelationshipAction={async (formData) => {
                  await deleteRelationshipAction(formData);
                }}
                updateRelationshipRouteAction={updateRelationshipRouteAction}
                updateTablePositionAction={updateTablePositionAction}
                updateTablePositionsAction={updateTablePositionsAction}
                updateTextNoteAction={updateTextNoteAction}
              />
            ) : (
              <div className="flex min-h-full items-center justify-center p-5">
                <div className="w-full max-w-xl rounded-md border border-dashed border-border bg-surface px-4 py-10 text-center">
                  <p className="text-sm font-semibold">업무 폴더가 없습니다.</p>
                  <p className="mt-1 text-sm text-text-secondary">
                    {canEdit ? "새 업무 폴더를 만든 뒤 ERD를 설계하세요." : "조회 가능한 업무 폴더가 없습니다."}
                  </p>
                  {canEdit && onCreateFolderClick ? (
                    <button
                      className="mt-4 inline-flex h-9 items-center justify-center gap-2 rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700"
                      type="button"
                      onClick={onCreateFolderClick}
                    >
                      <FolderPlus size={15} aria-hidden />
                      첫 업무 폴더 만들기
                    </button>
                  ) : null}
                </div>
              </div>
            )}
          </div>
          {diagram && diagram.tables.length > 0 ? (
            <div className="absolute bottom-14 right-2 z-20 flex flex-col items-end gap-2 sm:bottom-4 sm:right-4">
              {isMiniMapCollapsed ? (
                <button
                  aria-label="미니맵 펼치기"
                  className="inline-flex size-8 origin-bottom-right items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary shadow-sm transition-colors hover:bg-surface-muted hover:text-text-primary [animation:weberd-minimap-enter_180ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none"
                  title="미니맵 펼치기"
                  type="button"
                  onClick={() => setIsMiniMapCollapsed(false)}
                >
                  <MapIcon size={15} aria-hidden />
                  <ChevronUp size={12} aria-hidden />
                </button>
              ) : (
                <div className="origin-bottom-right [animation:weberd-minimap-enter_200ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none">
                  <DiagramMiniMap
                    canvasScale={scale}
                    miniMapSize={miniMapSize}
                    selectedTableId={selectedTableId}
                    scrollMetrics={scrollMetrics}
                    tablePositions={tablePositions}
                    tables={diagram.tables}
                    zoomPercentText={zoomPercentText}
                    onMoveViewport={moveMiniMapViewport}
                    onResize={setMiniMapSize}
                    onSelectZoomPreset={setCanvasZoomPreset}
                    onToggleCollapse={() => setIsMiniMapCollapsed(true)}
                  />
                </div>
              )}
            </div>
          ) : null}
          {isCanvasLoading ? <CanvasLoadingOverlay /> : null}
          {isRelationshipMutationLoading ? <CanvasLoadingOverlay label="관계선을 생성하고 있습니다." /> : null}
        </div>

        {tableManagementPresenceWarning ? (
          <div className="fixed left-1/2 top-20 z-[60] w-[min(760px,calc(100vw-32px))] -translate-x-1/2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 shadow-sm">
            {tableManagementPresenceWarning}
          </div>
        ) : null}

        {tableManagementData || isTableManagementLoading ? (
          <TableManagementLayer
            canEdit={canEdit}
            createColumnsAction={createColumnsAction}
            deleteConstraintAction={deleteConstraintAction}
            deleteRelationshipAction={deleteRelationshipAction}
            errorMessage={errorMessage}
            initialAddingColumn={initialAddingColumn}
            initialColumnId={tableManagementInitialColumnId}
            initialTab={tableManagementInitialTab}
            isLoading={isTableManagementLoading && !tableManagementData}
            onColumnsChanged={
              tableManagementData
                ? (columns, clickhouseOrderByColumnIds) =>
                    onTableColumnsChange?.(tableManagementData.id, columns, clickhouseOrderByColumnIds)
                : undefined
            }
            onConstraintsChanged={
              tableManagementData
                ? (constraints) => onTableConstraintsChange?.(tableManagementData.id, constraints)
                : undefined
            }
            onTableChanged={
              tableManagementData
                ? (tableDetails) => onTableDetailsChange?.(tableManagementData.id, tableDetails)
                : undefined
            }
            onClose={onCloseTableManagement}
            onRelationshipDeleted={async () => {
              await onReloadDiagram?.();
            }}
            returnToBasePath={tableManagementReturnToBasePath}
            saveColumnGridAction={saveColumnGridAction}
            saveConstraintAction={saveConstraintAction}
            table={tableManagementData}
            updateTableAction={updateTableAction}
            projectDbmsType={projectDbmsType}
          />
        ) : null}
      </section>
    </div>
  );
}

function getTableManagementPresenceWarning({
  currentFolderPresence,
  selectedColumnId,
  table,
}: {
  currentFolderPresence: ProjectPresenceParticipant[];
  selectedColumnId?: string;
  table: TableManagementData | null;
}) {
  if (!table) {
    return null;
  }

  const conflictingParticipant = currentFolderPresence.find((participant) => {
    if (participant.editingTargetType === "TABLE" && participant.editingTargetId === table.id) {
      return true;
    }

    return Boolean(
      selectedColumnId &&
        participant.editingTargetType === "COLUMN" &&
        participant.editingTargetId === selectedColumnId,
    );
  });

  return conflictingParticipant
    ? `${conflictingParticipant.displayName}님도 이 대상을 편집 중입니다.`
    : null;
}

function getDiagramLayoutSnapshot(diagram: DiagramData | null): DiagramLayoutSnapshot {
  return (
    diagram?.tables.map((table) => ({
      id: table.id,
      name: table.name,
      positionX: table.positionX,
      positionY: table.positionY,
      width: table.width,
      height: table.height,
    })) ?? []
  );
}

function mergeDiagramLayoutSnapshot(diagram: DiagramData | null, layoutSnapshot: DiagramLayoutSnapshot | null): DiagramData | null {
  if (!diagram || !layoutSnapshot) {
    return diagram;
  }

  const layoutByTableId = new Map(layoutSnapshot.map((table) => [table.id, table]));

  return {
    ...diagram,
    tables: diagram.tables.map((table) => {
      const layout = layoutByTableId.get(table.id);

      if (!layout) {
        return table;
      }

      return {
        ...table,
        positionX: layout.positionX,
        positionY: layout.positionY,
        width: layout.width,
        height: layout.height,
      };
    }),
  };
}

function getArrangedLayoutSnapshot(layoutSnapshot: DiagramLayoutSnapshot): DiagramLayoutSnapshot {
  const autoArrangeColumnGap = 96;
  const autoArrangeRowGap = 80;
  const autoArrangeColumns = 3;
  const sortedLayoutSnapshot = [...layoutSnapshot].sort((left, right) => left.name.localeCompare(right.name));
  const columnWidths = Array.from({ length: autoArrangeColumns }, () => 0);
  const rowHeights = Array.from({ length: Math.ceil(sortedLayoutSnapshot.length / autoArrangeColumns) }, () => 0);

  sortedLayoutSnapshot.forEach((table, index) => {
    const columnIndex = index % autoArrangeColumns;
    const rowIndex = Math.floor(index / autoArrangeColumns);

    columnWidths[columnIndex] = Math.max(columnWidths[columnIndex], table.width);
    rowHeights[rowIndex] = Math.max(rowHeights[rowIndex], table.height);
  });

  const columnOffsets = columnWidths.map((_, index) =>
    columnWidths.slice(0, index).reduce((offset, width) => offset + width + autoArrangeColumnGap, 0),
  );
  const rowOffsets = rowHeights.map((_, index) =>
    rowHeights.slice(0, index).reduce((offset, height) => offset + height + autoArrangeRowGap, 0),
  );

  return sortedLayoutSnapshot.map((table, index) => {
    const columnIndex = index % autoArrangeColumns;
    const rowIndex = Math.floor(index / autoArrangeColumns);

    return {
      ...table,
      positionX: 72 + columnOffsets[columnIndex],
      positionY: 72 + rowOffsets[rowIndex],
    };
  });
}

function areLayoutSnapshotsEqual(left: DiagramLayoutSnapshot, right: DiagramLayoutSnapshot) {
  if (left.length !== right.length) {
    return false;
  }

  return left.every((leftTable, index) => {
    const rightTable = right[index];

    return (
      rightTable &&
      leftTable.id === rightTable.id &&
      leftTable.positionX === rightTable.positionX &&
      leftTable.positionY === rightTable.positionY &&
      leftTable.width === rightTable.width &&
      leftTable.height === rightTable.height
    );
  });
}

function isCanvasDisplayMode(value: unknown): value is CanvasDisplayMode {
  return value === "logical" || value === "physical" || value === "both";
}

function FullscreenDiagonalIcon() {
  return (
    <svg
      aria-hidden
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M9 4H4v5" />
      <path d="M4 4l6 6" />
      <path d="M15 20h5v-5" />
      <path d="M20 20l-6-6" />
    </svg>
  );
}

function BothDisplayModeIcon() {
  return (
    <span className="relative block size-[15px]" aria-hidden>
      <Tag className="absolute left-0 top-0" size={11} aria-hidden />
      <Database className="absolute bottom-0 right-0" size={10} aria-hidden />
    </span>
  );
}

const canvasDisplayModeOptions: Array<{
  description: string;
  icon: React.ReactNode;
  label: string;
  value: CanvasDisplayMode;
}> = [
  {
    description: "표시명을 우선 보여줍니다.",
    icon: <Tag size={16} aria-hidden />,
    label: "논리",
    value: "logical",
  },
  {
    description: "DB 테이블명과 컬럼명을 보여줍니다.",
    icon: <Database size={16} aria-hidden />,
    label: "물리",
    value: "physical",
  },
  {
    description: "논리명과 물리명을 함께 보여줍니다.",
    icon: <BothDisplayModeIcon />,
    label: "둘다",
    value: "both",
  },
];

function CanvasToolOptionTooltip({
  description,
  title,
}: {
  description: string;
  title: string;
}) {
  return (
    <span className={canvasToolOptionTooltipClass} role="tooltip">
      <span className="block text-xs font-semibold text-text-primary">{title}</span>
      <span className="mt-0.5 block text-[11px] leading-4 text-text-muted">{description}</span>
    </span>
  );
}

function CanvasDisplayModeButtons({
  displayMode,
  isOpen,
  onSelectDisplayMode,
  onToggle,
}: {
  displayMode: CanvasDisplayMode;
  isOpen: boolean;
  onSelectDisplayMode: (displayMode: CanvasDisplayMode) => void;
  onToggle: () => void;
}) {
  const activeOption = canvasDisplayModeOptions.find((option) => option.value === displayMode) ?? canvasDisplayModeOptions[0];

  return (
    <div aria-label="테이블 표시 방식" className="group relative inline-flex" data-canvas-tool-menu-root>
      <button
        aria-expanded={isOpen}
        aria-label={`테이블 표시 방식: ${activeOption.label} 보기`}
        className="relative inline-flex size-8 items-center justify-center rounded-md border border-accent bg-accent-muted text-accent"
        title={`테이블 표시 방식: ${activeOption.label} 보기`}
        type="button"
        onClick={onToggle}
      >
        {activeOption.icon}
        <ChevronRight size={10} className="absolute right-0.5 bottom-0.5" aria-hidden />
      </button>
      {!isOpen ? (
        <span className={canvasToolTooltipClass} role="tooltip">
          <span className="block text-xs font-semibold text-text-primary">{`${activeOption.label} 보기`}</span>
          <span className="mt-0.5 block text-[11px] leading-4 text-text-muted">{activeOption.description}</span>
        </span>
      ) : null}
      {isOpen ? (
        <div className={canvasToolMenuBottomClass}>
          {canvasDisplayModeOptions.map((option) => {
            const isSelected = option.value === displayMode;

            return (
              <span className="group relative inline-flex" key={option.value}>
                <button
                  aria-label={`${option.label} 보기`}
                  className={`peer ${isSelected ? activeCanvasToolMenuButtonClass : canvasToolMenuButtonClass}`}
                  title={`${option.label} 보기`}
                  type="button"
                  onClick={() => {
                    onSelectDisplayMode(option.value);
                    onToggle();
                  }}
                >
                  {option.icon}
                </button>
                <CanvasToolOptionTooltip description={option.description} title={`${option.label} 보기`} />
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function ToolButton({
  active = false,
  description,
  disabled = false,
  icon,
  label,
  submit = false,
  title,
  onClick,
}: {
  active?: boolean;
  description?: string;
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
  submit?: boolean;
  title?: string;
  onClick?: () => void;
}) {
  const tooltipTitle = title ?? label;

  return (
    <span className="group relative inline-flex">
      <button
        aria-label={label}
        className={`inline-flex size-8 items-center justify-center rounded-md border ${
          disabled
            ? "cursor-not-allowed border-border-subtle bg-surface-muted text-text-muted opacity-50"
            : active
            ? "border-accent bg-accent-muted text-accent"
            : "border-border-subtle bg-surface text-text-secondary hover:bg-surface hover:text-text-primary"
        }`}
        disabled={disabled}
        title={description ? undefined : label}
        type={submit ? "submit" : "button"}
        onClick={onClick}
      >
        {icon}
      </button>
      {description ? (
        <span
          className={canvasToolTooltipClass}
          role="tooltip"
        >
          <span className="block text-xs font-semibold text-text-primary">{tooltipTitle}</span>
          <span className="mt-0.5 block text-[11px] leading-4 text-text-muted">{description}</span>
        </span>
      ) : null}
    </span>
  );
}

function RelationshipToolMenu({
  active = false,
  description,
  isOpen,
  relationshipType,
  onSelectRelationshipType,
  onToggle,
}: {
  active?: boolean;
  description?: string;
  isOpen: boolean;
  relationshipType: RelationshipType | null;
  onSelectRelationshipType: (relationshipType: RelationshipType) => void;
  onToggle: () => void;
}) {
  const activeLabel = relationshipType ? getRelationshipCardinalityLabel(relationshipType) : null;

  return (
    <div className="group relative inline-flex" data-canvas-tool-menu-root>
      <button
        aria-expanded={isOpen}
        aria-label="관계 유형 선택"
        className={`relative inline-flex size-8 items-center justify-center rounded-md border ${
          active
            ? "border-accent bg-accent-muted text-accent"
            : "border-border-subtle bg-surface text-text-secondary hover:bg-surface hover:text-text-primary"
        }`}
        title={activeLabel ? `관계 유형 선택: ${activeLabel}` : "관계 유형 선택"}
        type="button"
        onClick={onToggle}
      >
        {relationshipType ? <RelationshipCardinalityIcon relationshipType={relationshipType} /> : <RelationshipPlaceholderIcon />}
        <ChevronRight size={10} className="absolute right-0.5 bottom-0.5" aria-hidden />
      </button>
      {!isOpen && description ? (
        <span
          className={canvasToolTooltipClass}
          role="tooltip"
        >
          <span className="block text-xs font-semibold text-text-primary">관계 생성 모드</span>
          <span className="mt-0.5 block text-[11px] leading-4 text-text-muted">{description}</span>
        </span>
      ) : null}
      {isOpen ? (
        <div className={canvasToolMenuTopClass}>
          {relationshipOptions.map((option) => {
            const label = getRelationshipCardinalityLabel(option);
            const isSelected = relationshipType !== null && option === relationshipType;

            return (
              <span className="group relative inline-flex" key={option}>
                <button
                  aria-label={`${label} 관계 생성`}
                  className={`peer ${isSelected ? activeCanvasToolMenuButtonClass : canvasToolMenuButtonClass}`}
                  title={`${label} 관계 생성`}
                  type="button"
                  onClick={() => onSelectRelationshipType(option)}
                >
                  <RelationshipCardinalityIcon relationshipType={option} />
                </button>
                <CanvasToolOptionTooltip description={relationshipOptionDescriptions[option]} title={`${label} 관계 생성`} />
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function RelationshipPlaceholderIcon() {
  return <GitBranch size={16} aria-hidden />;
}

function RelationshipCardinalityIcon({
  relationshipType,
}: {
  relationshipType: RelationshipType;
}) {
  const pattern = getRelationshipIconPattern(relationshipType) as {
    left: CardinalityIconEnd;
    right: CardinalityIconEnd;
  };
  const [leftLabel, rightLabel] = getRelationshipIconLabels(relationshipType);

  return (
    <svg aria-hidden className="h-6 w-6" fill="none" focusable="false" viewBox="0 0 32 24">
      <text fill="currentColor" fontSize={7} fontWeight={700} textAnchor="middle" x="8" y="7">
        {leftLabel}
      </text>
      <text fill="currentColor" fontSize={7} fontWeight={700} textAnchor="middle" x="24" y="7">
        {rightLabel}
      </text>
      <path d="M8 15h16" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
      <CardinalityEnd kind={pattern.left} side="left" />
      <CardinalityEnd kind={pattern.right} side="right" />
    </svg>
  );
}

function getRelationshipIconLabels(relationshipType: RelationshipType) {
  if (relationshipType === "MANY_TO_MANY") {
    return ["N", "M"] as const;
  }

  if (relationshipType === "ONE_TO_ONE") {
    return ["1", "1"] as const;
  }

  return ["1", "N"] as const;
}

function CardinalityEnd({
  kind,
  side,
}: {
  kind: CardinalityIconEnd;
  side: "left" | "right";
}) {
  const x = side === "left" ? 8 : 24;
  const direction = side === "left" ? 1 : -1;

  if (kind === "one") {
    return <path d={`M${x} 11v8`} stroke="currentColor" strokeLinecap="round" strokeWidth="2" />;
  }

  return (
    <path
      d={`M${x} 15l${direction * 5} -4M${x} 15l${direction * 5} 4M${x} 15h${direction * 5}`}
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
    />
  );
}
