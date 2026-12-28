"use client";

import Link from "next/link";
import { FileCode2, FolderOpen, FolderPlus, FolderTree, House, MoreHorizontal, Search, Table2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useToast } from "@/components/ui/toast-provider";
import { DdlExportDialog } from "@/features/ddl-export/ddl-export-dialog";
import type { DdlDbmsType, DdlExportTable } from "@/features/ddl-export/ddl-export-types";
import { formatDashboardDateTime } from "@/features/dashboard/dashboard-date-format.mjs";
import type { RelationshipRouteWaypoints } from "@/features/projects/canvas/orthogonal-relationship-route";
import {
  applyPendingChangesToDiagram,
  hasPendingCanvasChanges,
  hasPendingStructuralCanvasChanges,
  isTempTableId,
  mergePendingRelationshipRoute,
  mergePendingTableLayouts,
  mergePendingTextNoteContent,
  mergePendingTextNoteLayout,
  stagePendingRelationshipCreation,
  stagePendingRelationshipDeletion,
  stagePendingTableCreation,
  stagePendingTableDeletions,
  stagePendingTextNoteCreation,
  stagePendingTextNoteDeletion,
  subtractSavedCanvasChanges,
  TEMP_RELATIONSHIP_ID_PREFIX,
  TEMP_TABLE_ID_PREFIX,
  TEMP_TEXT_NOTE_ID_PREFIX,
  type PendingCanvasChanges,
  type PendingRelationshipRouteChange,
  type PendingTableLayoutChange,
  type PendingTextNoteLayoutChange,
} from "@/features/projects/canvas-pending-changes";
import { CanvasSaveButton } from "@/features/projects/canvas-save-button";
import { CanvasZoomController } from "@/features/projects/canvas-zoom-controller";
import { ProjectEditorWorkspace } from "@/features/projects/project-editor-workspace";
import { ProjectFolderTree, type ProjectFolderTreeItem } from "@/features/projects/project-folder-tree";
import { getProjectSaveFailureMessage, trackProjectSave } from "@/features/projects/project-save-status";
import { UnsavedCanvasChangesDialog } from "@/features/projects/unsaved-canvas-changes-dialog";
import {
  useProjectPresenceHeartbeat,
  useProjectPresenceSnapshot,
  type PresenceEditingTargetType,
  type ProjectPresenceParticipant,
} from "@/features/projects/project-presence";
import {
  closeProjectTableSelection,
  resolveProjectSelection,
  selectProjectRelationship,
} from "@/features/projects/project-selection.js";
import {
  consumeProjectListEntry,
  stripProjectTableDetailSelection,
} from "@/features/projects/project-entry-selection.mjs";
import { logProjectTableDetailDebug } from "@/features/projects/project-table-detail-debug";
import type {
  TableManagementAction,
  TableManagementColumnData,
  TableManagementConstraintData,
  TableManagementData,
  TableManagementTableDetails,
  TableManagementTabKey,
} from "@/features/table-management/table-management-types";

type FormAction = (formData: FormData) => void | Promise<unknown>;
type CreateFolderAction = (formData: FormData) => void | ProjectFolder | Promise<void | ProjectFolder>;
type ServerFormAction = (formData: FormData) => void | Promise<unknown>;
type MutationAction = (formData: FormData) => void | Promise<unknown>;

type ProjectColumn = {
  id: string;
  name: string;
  displayName: string | null;
  type: string;
  length: number | null;
  precision: number | null;
  scale: number | null;
  notNull: boolean;
  defaultValue: string | null;
  description: string | null;
  isPrimaryKey: boolean;
  isUnique?: boolean;
  isIndexed?: boolean;
  dbmsAttributes?: {
    kind: "MATERIALIZED" | "ALIAS" | "EPHEMERAL" | "CODEC" | "TTL";
    expression: string;
    sortOrder: number;
  }[];
};

type ProjectTable = {
  id: string;
  name: string;
  displayName: string | null;
  secondaryName: string | null;
  description: string | null;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  columns: ProjectColumn[];
  constraints?: ProjectConstraint[];
  clickhouseOrderByKeys?: {
    columnId: string;
    sortOrder: number;
    column: {
      id: string;
      name: string;
    };
  }[];
  isDetailLoaded?: boolean;
  _count: {
    columns: number;
    foreignKeys: number;
    references: number;
  };
};

type DuplicatedProjectColumn = Pick<
  ProjectColumn,
  "displayName" | "id" | "isIndexed" | "isPrimaryKey" | "isUnique" | "length" | "name" | "notNull" | "precision" | "scale" | "type"
>;

type DuplicatedProjectTable = {
  id: string;
  name: string;
  displayName: string | null;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  columns: DuplicatedProjectColumn[];
};

type DuplicateTableAction = (formData: FormData) => void | Promise<void | { duplicatedTable?: DuplicatedProjectTable; duplicatedTableId: string }>;

type ProjectConstraint = {
  id: string;
  type: "PRIMARY_KEY" | "UNIQUE" | "INDEX";
  name: string;
  nameSource: "AUTO" | "MANUAL";
  columns: {
    columnId: string;
    sortOrder: number;
    column: {
      id: string;
      name: string;
    };
  }[];
};

type ProjectRelationship = {
  id: string;
  relationshipType: "MANY_TO_ONE" | "MANY_TO_MANY" | "ONE_TO_ONE";
  manyToManyGroupId: string | null;
  foreignKeyTableId: string;
  foreignKeyColumnId: string;
  referencedTableId: string;
  referencedColumnId: string;
  routeBendOffsetX?: number;
  routeBendOffsetY?: number;
  routeSourceOffsetY?: number;
  routeTargetOffsetX?: number;
  routeTargetOffsetY?: number;
  routeTargetCornerOffsetY?: number;
  routeWaypoints?: RelationshipRouteWaypoints | null;
  foreignKeyTable: {
    id: string;
    name: string;
    displayName: string | null;
  };
  foreignKeyColumn: {
    id: string;
    name: string;
  };
  referencedTable: {
    id: string;
    name: string;
    displayName: string | null;
  };
  referencedColumn: {
    id: string;
    name: string;
  };
};

type ProjectTextNote = {
  id: string;
  content: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  fontSize: number;
};

type ProjectDiagram = {
  id: string;
  tables: ProjectTable[];
  relationships: ProjectRelationship[];
  textNotes: ProjectTextNote[];
  _count: {
    tables: number;
    relationships: number;
  };
};

type ProjectFolder = {
  id: string;
  name: string;
  description: string | null;
  latestUpdatedAt: Date | string;
  updatedAt?: Date | string;
  erdVersion?: string;
  isErdLoaded?: boolean;
  diagrams: ProjectDiagram[];
};

type LoadedProjectRelationship = Omit<
  ProjectRelationship,
  "foreignKeyColumn" | "foreignKeyTable" | "referencedColumn" | "referencedTable"
> & Partial<Pick<ProjectRelationship, "foreignKeyColumn" | "foreignKeyTable" | "referencedColumn" | "referencedTable">>;

type LoadedProjectDiagram = Omit<ProjectDiagram, "relationships"> & {
  relationships: LoadedProjectRelationship[];
};

type LoadedProjectFolder = Omit<ProjectFolder, "diagrams"> & {
  diagrams: LoadedProjectDiagram[];
};

type ProjectConstraintNamingRule = {
  format: string | null;
  prefix: string;
  separator: string;
  type: "PRIMARY_KEY" | "UNIQUE" | "INDEX";
};

type ProjectWorkspaceClientProps = {
  arrangeDiagramAction: FormAction;
  canEdit: boolean;
  canResizeTables?: boolean;
  constraintNamingRules: ProjectConstraintNamingRule[];
  createColumnsAction: TableManagementAction;
  dateSnapshot: string;
  createFolderAction: CreateFolderAction;
  createRelationshipAction: TableManagementAction;
  createTableAction: ServerFormAction;
  createTextNoteAction: MutationAction;
  duplicateTableAction: DuplicateTableAction;
  deleteConstraintAction: TableManagementAction;
  deleteFolderAction: FormAction;
  deleteRelationshipAction: TableManagementAction;
  deleteTableAction: MutationAction;
  deleteTextNoteAction: MutationAction;
  errorMessage?: string;
  ddlDataApiPath?: string;
  erdApiPath?: string;
  enableDdlExport?: boolean;
  folders: ProjectFolder[];
  presenceApiPath?: string;
  initialQuery: {
    adding?: string;
    columnId?: string;
    folderId?: string;
    relationshipId?: string;
    search?: string;
    tab?: string;
    tableId?: string;
  };
  projectDbmsType: DdlDbmsType;
  projectId: string;
  saveColumnGridAction: TableManagementAction;
  saveConstraintAction: TableManagementAction;
  searchApiPath?: string;
  selectionBasePath?: string;
  tableDetailApiPath?: string;
  updateFolderAction: FormAction;
  updateRelationshipRouteAction: FormAction;
  updateTableAction: TableManagementAction;
  updateTablePositionAction: FormAction;
  updateTablePositionsAction: FormAction;
  updateTextNoteAction: MutationAction;
};

type ProjectSelectionState = {
  columnId?: string;
  folderId?: string;
  isTableDetailsOpen?: boolean;
  tab?: TableManagementTabKey;
  tableId?: string;
  relationshipId?: string;
};
type ProjectSelectionHistoryMode = "none" | "push";

type SearchMatchType = "table" | "column";
type SearchMatch = {
  kind: SearchMatchType;
  folderId: string;
  folderName: string;
  tableId: string;
  tableName: string;
  columnId?: string;
  columnName?: string;
};

const CANVAS_LOADING_MIN_VISIBLE_MS = 280;
const TABLE_DETAIL_LOADING_DELAY_MS = 180;

function getProjectSelectionStorageKey(projectId: string) {
  return `weberd:project-selection:${projectId}`;
}

function normalizeStoredProjectSelection(value: unknown): ProjectSelectionState {
  if (!value || typeof value !== "object") {
    return {};
  }

  const input = value as Partial<Record<keyof ProjectSelectionState, unknown>>;
  const tab = input.tab === "relationships" || input.tab === "constraints" || input.tab === "columns"
    ? input.tab
    : undefined;

  return {
    columnId: typeof input.columnId === "string" ? input.columnId : undefined,
    folderId: typeof input.folderId === "string" ? input.folderId : undefined,
    isTableDetailsOpen: input.isTableDetailsOpen === true,
    relationshipId: typeof input.relationshipId === "string" ? input.relationshipId : undefined,
    tab,
    tableId: typeof input.tableId === "string" ? input.tableId : undefined,
  };
}

function readStoredProjectSelection(projectId: string): ProjectSelectionState {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const storedValue = window.localStorage.getItem(getProjectSelectionStorageKey(projectId));

    return storedValue ? normalizeStoredProjectSelection(JSON.parse(storedValue)) : {};
  } catch {
    return {};
  }
}

function writeStoredProjectSelection(projectId: string, selection: ProjectSelectionState) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(getProjectSelectionStorageKey(projectId), JSON.stringify(selection));
  } catch {
    // localStorage may be unavailable in private browsing or restricted environments.
  }
}

function readProjectSelectionFromQuery(search: string): ProjectSelectionState {
  const params = new URLSearchParams(search);

  return {
    columnId: params.get("columnId") ?? undefined,
    folderId: params.get("folderId") ?? undefined,
    isTableDetailsOpen: Boolean(params.get("tableId")),
    relationshipId: params.get("relationshipId") ?? undefined,
    tab:
      params.get("tab") === "relationships" || params.get("tab") === "constraints" || params.get("tab") === "columns"
        ? (params.get("tab") as TableManagementTabKey)
        : undefined,
    tableId: params.get("tableId") ?? undefined,
  };
}

function hasProjectSelectionQuery(selection: ProjectSelectionState) {
  return Boolean(selection.folderId || selection.tableId || selection.relationshipId || selection.tab || selection.columnId);
}

function isProjectFolder(value: unknown): value is ProjectFolder {
  return Boolean(
    value
      && typeof value === "object"
      && typeof (value as ProjectFolder).id === "string"
      && typeof (value as ProjectFolder).name === "string"
      && Array.isArray((value as ProjectFolder).diagrams),
  );
}

function sortProjectFoldersByName(projectFolders: ProjectFolder[]) {
  return [...projectFolders].sort((firstFolder, secondFolder) => {
    const nameOrder = firstFolder.name.localeCompare(secondFolder.name, "ko", { sensitivity: "base" });

    return nameOrder || firstFolder.id.localeCompare(secondFolder.id);
  });
}

function getInitialProjectSelectionFromQuery(initialQuery: ProjectWorkspaceClientProps["initialQuery"]): ProjectSelectionState {
  const querySelection: ProjectSelectionState = {
    columnId: initialQuery.columnId,
    folderId: initialQuery.folderId,
    isTableDetailsOpen: Boolean(initialQuery.tableId),
    tab:
      initialQuery.tab === "relationships" || initialQuery.tab === "constraints" || initialQuery.tab === "columns"
        ? initialQuery.tab
        : undefined,
    tableId: initialQuery.tableId,
    relationshipId: initialQuery.relationshipId,
  };

  return hasProjectSelectionQuery(querySelection) ? querySelection : {};
}

function getSafeDateSnapshot(dateSnapshot: string) {
  const nextDate = new Date(dateSnapshot);

  return Number.isFinite(nextDate.getTime()) ? nextDate : new Date();
}

function getSafeDateValue(value: Date | string | null | undefined, fallback: Date) {
  const nextDate = value instanceof Date ? value : new Date(value ?? "");

  return Number.isFinite(nextDate.getTime()) ? nextDate : fallback;
}

export function ProjectWorkspaceClient({
  arrangeDiagramAction,
  canEdit,
  canResizeTables = canEdit,
  constraintNamingRules,
  createColumnsAction,
  dateSnapshot,
  createFolderAction,
  createRelationshipAction,
  createTableAction,
  createTextNoteAction,
  duplicateTableAction,
  deleteConstraintAction,
  deleteFolderAction,
  deleteRelationshipAction,
  deleteTableAction,
  deleteTextNoteAction,
  errorMessage,
  ddlDataApiPath,
  erdApiPath,
  enableDdlExport = true,
  folders,
  presenceApiPath,
  initialQuery,
  projectDbmsType,
  projectId,
  saveColumnGridAction,
  saveConstraintAction,
  searchApiPath,
  selectionBasePath,
  tableDetailApiPath,
  updateFolderAction,
  updateRelationshipRouteAction,
  updateTableAction,
  updateTablePositionAction,
  updateTablePositionsAction,
  updateTextNoteAction,
}: ProjectWorkspaceClientProps) {
  const initialQueryAdding = initialQuery.adding;
  const initialQueryColumnId = initialQuery.columnId;
  const initialQueryFolderId = initialQuery.folderId;
  const initialQueryRelationshipId = initialQuery.relationshipId;
  const initialQuerySearch = initialQuery.search;
  const initialQueryTab = initialQuery.tab;
  const initialQueryTableId = initialQuery.tableId;
  const { showToast } = useToast();
  const [selection, setSelection] = useState<ProjectSelectionState>(() => getInitialProjectSelectionFromQuery(initialQuery));
  const [isCreateFolderPanelOpen, setIsCreateFolderPanelOpen] = useState(false);
  const [isDdlExportDialogOpen, setIsDdlExportDialogOpen] = useState(false);
  const [isCanvasLoading, setIsCanvasLoading] = useState(false);
  const [shouldShowTableManagementLoading, setShouldShowTableManagementLoading] = useState(false);
  const [, setCurrentEditLockToken] = useState<string | null>(null);
  const [isMobileWorkspaceLayerOpen, setIsMobileWorkspaceLayerOpen] = useState(false);
  const mobileDockRoot = useElementById("project-mobile-workspace-dock");
  const canvasSaveSlotRoot = useElementById("project-canvas-save-slot");
  const [pendingCanvasChanges, setPendingCanvasChanges] = useState<PendingCanvasChanges | null>(null);
  const [isSavingCanvasChanges, setIsSavingCanvasChanges] = useState(false);
  const [canvasResetRevision, setCanvasResetRevision] = useState(0);
  const [pendingNavigationAction, setPendingNavigationAction] = useState<(() => void) | null>(null);
  const isSavingCanvasChangesRef = useRef(false);
  const tempEntitySequenceRef = useRef(1);
  const reloadSelectedFolderDiagramRef = useRef<(() => Promise<void>) | null>(null);
  const [folderLoadError, setFolderLoadError] = useState<string | null>(null);
  const [folderLoadRetryKey, setFolderLoadRetryKey] = useState(0);
  const [projectFolders, setProjectFolders] = useState(folders);
  const [ddlExportTables, setDdlExportTables] = useState<DdlExportTable[]>([]);
  const [ddlExportFolderId, setDdlExportFolderId] = useState<string | null>(null);
  const [ddlExportError, setDdlExportError] = useState<string | null>(null);
  const [isDdlExportLoading, setIsDdlExportLoading] = useState(false);
  const [tableDetailError, setTableDetailError] = useState<string | null>(null);
  const [fetchedSearchResultGroups, setFetchedSearchResultGroups] = useState<Array<{ folderName: string; folderId: string; matches: SearchMatch[] }>>([]);
  const [fetchedSearchResultCount, setFetchedSearchResultCount] = useState(0);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const [selectedCanvasTableIds, setSelectedCanvasTableIds] = useState<string[]>([]);
  // 좌측 메뉴·검색에서 테이블을 선택할 때마다 증가시켜 캔버스의 기존 다중 선택을 초기화한다.
  const [tableSelectionRevision, setTableSelectionRevision] = useState(0);
  const [searchKeyword, setSearchKeyword] = useState(initialQuerySearch?.trim() ?? "");
  const canvasLoadingStartedAtRef = useRef<number | null>(null);
  const canvasLoadingTimeoutRef = useRef<number | null>(null);
  const dateSnapshotDate = useMemo(() => getSafeDateSnapshot(dateSnapshot), [dateSnapshot]);
  const selectionResult = useMemo(
    () => resolveProjectSelection(projectFolders, selection),
    [projectFolders, selection],
  );
  const selectedFolder = selectionResult.selectedFolder;
  const isSelectedFolderErdLoaded = selectedFolder ? selectedFolder.isErdLoaded !== false : true;
  const activeDiagram: ProjectDiagram | null = isSelectedFolderErdLoaded ? selectionResult.activeDiagram : null;
  const activePendingCanvasChanges = useMemo(
    () =>
      pendingCanvasChanges && activeDiagram && pendingCanvasChanges.diagramId === activeDiagram.id
        ? pendingCanvasChanges
        : null,
    [activeDiagram, pendingCanvasChanges],
  );
  const hasUnsavedCanvasChanges = useMemo(
    () => hasPendingCanvasChanges(activePendingCanvasChanges),
    [activePendingCanvasChanges],
  );
  const effectiveActiveDiagram = useMemo<ProjectDiagram | null>(
    () => (activeDiagram ? applyPendingChangesToDiagram(activeDiagram, activePendingCanvasChanges) : null),
    [activeDiagram, activePendingCanvasChanges],
  );
  const selectedTable = isSelectedFolderErdLoaded ? selectionResult.selectedTable : null;
  const selectedRelationship = isSelectedFolderErdLoaded ? selectionResult.selectedRelationship : null;
  const shouldShowSidebarActions = canEdit || enableDdlExport;
  const selectedFolderTableCount = selectedFolder?.diagrams[0]?._count.tables ?? 0;
  const { refresh: refreshPresenceSnapshot, snapshot: presenceSnapshot } = useProjectPresenceSnapshot({
    apiPath: presenceApiPath,
    enabled: Boolean(presenceApiPath),
    folderId: selectedFolder?.id ?? null,
  });
  const folderEditLockIndicators = useMemo(
    () => getFolderEditLockIndicators(presenceSnapshot.folderEditLocks),
    [presenceSnapshot.folderEditLocks],
  );
  const folderTreeItems = useMemo(
    () =>
      projectFolders.map((folder) => {
        const rawFolderDiagram = folder.diagrams[0] ?? null;
        const folderDiagram =
          selectedFolder?.id === folder.id && effectiveActiveDiagram ? effectiveActiveDiagram : rawFolderDiagram;

        return {
          editLockIndicator: folderEditLockIndicators.get(folder.id),
          id: folder.id,
          name: folder.name,
          description: folder.description,
          latestUpdatedAtText: formatDashboardDateTime(getSafeDateValue(folder.latestUpdatedAt, dateSnapshotDate), dateSnapshotDate),
          tableCount: folderDiagram?._count.tables ?? 0,
          relationshipCount: folderDiagram?._count.relationships ?? 0,
          tables:
            folderDiagram?.tables.map((table) => ({
              id: table.id,
              name: table.name,
              displayName: table.displayName,
              columnCount: table._count.columns,
              relationshipCount: table._count.foreignKeys + table._count.references,
            })) ?? [],
        };
      }),
    [dateSnapshotDate, effectiveActiveDiagram, folderEditLockIndicators, projectFolders, selectedFolder?.id],
  );
  const normalizedSearchKeyword = searchKeyword.toLowerCase();
  const hasProjectSearch = normalizedSearchKeyword.length >= 2;
  const searchResultGroups = hasProjectSearch ? fetchedSearchResultGroups : [];
  const searchResultCount = hasProjectSearch ? fetchedSearchResultCount : 0;
  const isSearchResultLoading = hasProjectSearch && isSearchLoading;
  const selectedTableManagementData =
    selectedFolder && activeDiagram && selectedTable && selection.isTableDetailsOpen && selectedTable.isDetailLoaded
      ? toTableManagementData({
          diagramId: activeDiagram.id,
          constraintNamingRules,
          diagram: activeDiagram,
          folderId: selectedFolder.id,
          folderName: selectedFolder.name,
          dbmsType: projectDbmsType,
          projectId,
          table: selectedTable,
        })
      : null;
  const tableManagementReturnToBasePath = selectedFolder
    ? `${selectionBasePath ?? `/projects/${projectId}`}?folderId=${selectedFolder.id}`
    : (selectionBasePath ?? `/projects/${projectId}`);
  const tableManagementInitialTab: TableManagementTabKey =
    selection.tab === "relationships" || selection.relationshipId
      ? "relationships"
      : selection.tab === "constraints"
        ? "constraints"
          : selection.tab === "columns" || selection.columnId
            ? "columns"
            : "table";
  const selectedTableIdExistsInSelectedFolder = Boolean(
    selectedFolder
      && selection.tableId
      && selectedFolder.diagrams.some((diagram: ProjectDiagram) =>
        diagram.tables.some((table: ProjectTable) => table.id === selection.tableId),
      ),
  );
  const isTableManagementLoading = Boolean(
    selectedFolder
      && selection.isTableDetailsOpen
      && selection.tableId
      && !selectedTableManagementData
      && !tableDetailError
      && selectedTableIdExistsInSelectedFolder,
  );
  const hasSelectedTableManagementData = Boolean(selectedTableManagementData);
  useEffect(() => {
    const loadingDelayMs = isTableManagementLoading ? TABLE_DETAIL_LOADING_DELAY_MS : 0;
    const timeoutId = window.setTimeout(() => {
      setShouldShowTableManagementLoading(isTableManagementLoading);
    }, loadingDelayMs);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isTableManagementLoading]);
  useEffect(() => {
    logProjectTableDetailDebug("workspace.tableDetailState", {
      folderId: selection.folderId ?? null,
      hasTableManagementData: hasSelectedTableManagementData,
      isTableDetailsOpen: selection.isTableDetailsOpen === true,
      isTableManagementLoading,
      shouldShowTableManagementLoading,
      selectedFolderId: selectedFolder?.id ?? null,
      selectedTableDetailLoaded: selectedTable?.isDetailLoaded === true,
      selectedTableId: selectedTable?.id ?? null,
      tableDetailError,
      tableId: selection.tableId ?? null,
    });
  }, [
    isTableManagementLoading,
    shouldShowTableManagementLoading,
    selectedFolder?.id,
    selectedTable?.id,
    selectedTable?.isDetailLoaded,
    hasSelectedTableManagementData,
    selection.folderId,
    selection.isTableDetailsOpen,
    selection.tableId,
    tableDetailError,
  ]);
  const isCurrentFolderLockedByOther = canEdit
    && Boolean(selectedFolder && presenceSnapshot.folderEditLock && !presenceSnapshot.folderEditLock.isCurrentViewer);
  const effectiveCanEdit = canEdit && !isCurrentFolderLockedByOther;
  const editingPresence = getEditingPresence({
    canEdit: effectiveCanEdit,
    selectedColumnId: selection.columnId,
    selectedRelationshipId: selection.relationshipId,
    selectedTable: selectedTableManagementData,
    selectedTab: tableManagementInitialTab,
  });
  const presenceHeartbeat = useMemo(() => ({
    diagramId: activeDiagram?.id ?? null,
    editingTargetId: editingPresence.id,
    editingTargetLabel: editingPresence.label,
    editingTargetType: editingPresence.type,
    folderId: selectedFolder?.id ?? null,
    route: selectionBasePath ?? `/projects/${projectId}`,
    viewLabel: selectedFolder ? `${selectedFolder.name} 업무` : "프로젝트 화면",
  }), [
    activeDiagram?.id,
    editingPresence.id,
    editingPresence.label,
    editingPresence.type,
    projectId,
    selectedFolder,
    selectionBasePath,
  ]);
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("weberd:feedback-context", {
        detail: {
          diagramId: activeDiagram?.id ?? null,
          folderId: selectedFolder?.id ?? null,
          projectId,
          tableId: selection.tableId ?? selectedTable?.id ?? null,
        },
      }),
    );
  }, [activeDiagram?.id, projectId, selectedFolder?.id, selectedTable?.id, selection.tableId]);
  const handleEditLockTokenChange = useCallback((editLock: { expiresAt: string | null; token: string | null }) => {
    setCurrentEditLockToken(editLock.expiresAt && editLock.token ? editLock.token : null);
  }, []);
  useProjectPresenceHeartbeat({
    apiPath: presenceApiPath,
    enabled: Boolean(presenceApiPath),
    heartbeat: presenceHeartbeat,
    onEditLockTokenChange: handleEditLockTokenChange,
  });
  const markFolderEditingFromFormData = useCallback(async (formData: FormData) => {
    const folderId = formData.get("folderId")?.toString().trim();

    if (!presenceApiPath || !folderId) {
      return null;
    }

    const response = await fetch(presenceApiPath, {
      body: JSON.stringify({
        diagramId: formData.get("diagramId")?.toString() ?? null,
        editingTargetId: folderId,
        editingTargetLabel: "업무",
        editingTargetType: "FOLDER",
        folderId,
        route: selectionBasePath ?? `/projects/${projectId}`,
        viewLabel: selectedFolder?.id === folderId ? `${selectedFolder.name} 업무` : "프로젝트 화면",
      }),
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    }).catch(() => null);

    if (!response?.ok) {
      return null;
    }

    const payload = await response.json().catch(() => null);
    const editLockToken = typeof payload?.editLockToken === "string" ? payload.editLockToken : null;
    const editLockExpiresAt = typeof payload?.editLockExpiresAt === "string" ? payload.editLockExpiresAt : null;

    if (!editLockToken || !editLockExpiresAt) {
      return null;
    }

    setCurrentEditLockToken(editLockToken);
    void refreshPresenceSnapshot();

    return editLockToken;
  }, [
    presenceApiPath,
    projectId,
    refreshPresenceSnapshot,
    selectedFolder?.id,
    selectedFolder?.name,
    selectionBasePath,
  ]);
  const attachCurrentEditLockToken = useCallback(async (formData: FormData) => {
    const editLockToken = await markFolderEditingFromFormData(formData);

    if (editLockToken) {
      formData.set("editLockToken", editLockToken);
    }
  }, [markFolderEditingFromFormData]);
  const withCurrentEditLockToken = useCallback((action: TableManagementAction) => async (formData: FormData) => {
    await attachCurrentEditLockToken(formData);

    return action(formData);
  }, [attachCurrentEditLockToken]);
  const withCurrentEditLockTokenFormAction = useCallback((action: ServerFormAction) => async (formData: FormData) => {
    await attachCurrentEditLockToken(formData);

    return action(formData);
  }, [attachCurrentEditLockToken]);
  const withCurrentEditLockTokenVoidFormAction = useCallback((action: ServerFormAction) => async (formData: FormData) => {
    await withCurrentEditLockTokenFormAction(action)(formData);
  }, [withCurrentEditLockTokenFormAction]);
  const withCurrentEditLockTokenMutationAction = useCallback((action: MutationAction) => async (formData: FormData) => {
    await attachCurrentEditLockToken(formData);

    return action(formData);
  }, [attachCurrentEditLockToken]);
  const withCurrentEditLockTokenDuplicateAction = useCallback((action: DuplicateTableAction) => async (formData: FormData) => {
    await attachCurrentEditLockToken(formData);

    return action(formData);
  }, [attachCurrentEditLockToken]);
  const initialDdlAppliedTableIds = selectedCanvasTableIds.length > 1 ? selectedCanvasTableIds : [];
  const folderErdApiPath = erdApiPath ?? `/api/projects/${encodeURIComponent(projectId)}/folders`;
  const folderDdlDataApiPath = ddlDataApiPath ?? `/api/projects/${encodeURIComponent(projectId)}/folders`;
  const projectSearchApiPath = searchApiPath ?? `/api/projects/${encodeURIComponent(projectId)}/search`;
  const projectTableDetailApiPath = tableDetailApiPath ?? `/api/projects/${encodeURIComponent(projectId)}/tables`;
  const fetchFolderErd = useCallback(async (selectedFolder: ProjectFolder, signal?: AbortSignal) => {
    const response = await fetch(`${folderErdApiPath}/${encodeURIComponent(selectedFolder.id)}/erd`, {
      cache: "no-store",
      headers: selectedFolder.erdVersion && selectedFolder.isErdLoaded !== false
        ? {
            "If-None-Match": `"${selectedFolder.erdVersion}"`,
          }
        : undefined,
      signal,
    });

    if (response.status === 304) {
      return null;
    }

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(payload?.message ?? "업무 ERD를 불러오지 못했습니다.");
    }

    if (!payload?.folder) {
      throw new Error("업무 ERD 응답을 확인하지 못했습니다.");
    }

    return normalizeLoadedFolder(payload.folder as LoadedProjectFolder, response.headers.get("ETag"));
  }, [folderErdApiPath]);

  const fetchDdlExportTables = useCallback(async (folderId: string) => {
    setIsDdlExportLoading(true);

    try {
      const response = await fetch(`${folderDdlDataApiPath}/${encodeURIComponent(folderId)}/ddl-data`, {
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message ?? "DDL 데이터를 불러오지 못했습니다.");
      }

      setDdlExportTables(Array.isArray(payload?.tables) ? payload.tables : []);
      setDdlExportFolderId(folderId);
      setDdlExportError(null);
    } catch (error) {
      setDdlExportTables([]);
      setDdlExportError(error instanceof Error ? error.message : "DDL 데이터를 불러오지 못했습니다.");
    } finally {
      setIsDdlExportLoading(false);
    }
  }, [folderDdlDataApiPath]);

  const fetchTableDetail = useCallback(async (tableId: string, signal?: AbortSignal) => {
    setTableDetailError(null);
    const detailUrl = `${projectTableDetailApiPath}/${encodeURIComponent(tableId)}/detail`;
    logProjectTableDetailDebug("workspace.tableDetailFetch.start", {
      tableId,
      url: detailUrl,
    });

    try {
      const response = await fetch(detailUrl, {
        cache: "no-store",
        signal,
      });
      const payload = await response.json().catch(() => null);
      logProjectTableDetailDebug("workspace.tableDetailFetch.response", {
        hasTable: Boolean(payload?.table),
        status: response.status,
        tableId,
        url: detailUrl,
      });

      if (!response.ok) {
        throw new Error(payload?.message ?? "테이블 상세 정보를 불러오지 못했습니다.");
      }

      if (!payload?.table) {
        throw new Error("테이블 상세 응답을 확인하지 못했습니다.");
      }

      setProjectFolders((currentFolders) => replaceProjectTable(currentFolders, {
        ...(payload.table as ProjectTable),
        isDetailLoaded: true,
      }));
      logProjectTableDetailDebug("workspace.tableDetailFetch.loaded", { tableId });
    } catch (error) {
      if ((error as { name?: string })?.name !== "AbortError") {
        const message = error instanceof Error ? error.message : "테이블 상세 정보를 불러오지 못했습니다.";
        logProjectTableDetailDebug("workspace.tableDetailFetch.error", {
          message,
          tableId,
          url: detailUrl,
        });
        setTableDetailError(message);
      }
    }
  }, [projectTableDetailApiPath]);

  useEffect(() => {
    const selectedTableId = selection.tableId;

    if (!selectedTableId || !selection.isTableDetailsOpen || selectedTable?.isDetailLoaded) {
      logProjectTableDetailDebug("workspace.tableDetailFetch.skipped", {
        hasSelectedTable: Boolean(selectedTable),
        isDetailLoaded: selectedTable?.isDetailLoaded === true,
        isTableDetailsOpen: selection.isTableDetailsOpen === true,
        tableId: selectedTableId ?? null,
      });
      return;
    }

    const abortController = new AbortController();
    const timeoutId = window.setTimeout(() => {
      void fetchTableDetail(selectedTableId, abortController.signal);
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
      abortController.abort();
    };
  }, [fetchTableDetail, selectedTable, selection.isTableDetailsOpen, selection.tableId]);

  const stageTableLayoutChanges = useCallback(
    (updates: Array<{ tableId: string } & PendingTableLayoutChange>) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder || updates.length === 0) {
        return;
      }

      setPendingCanvasChanges((current) =>
        mergePendingTableLayouts(current, activeDiagram.id, selectedFolder.id, updates, activeDiagram.tables),
      );
    },
    [activeDiagram, effectiveCanEdit, selectedFolder],
  );

  const stageTextNoteLayoutChange = useCallback(
    (textNoteId: string, layout: PendingTextNoteLayoutChange) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder) {
        return;
      }

      setPendingCanvasChanges((current) =>
        mergePendingTextNoteLayout(current, activeDiagram.id, selectedFolder.id, textNoteId, layout, activeDiagram.textNotes),
      );
    },
    [activeDiagram, effectiveCanEdit, selectedFolder],
  );

  const stageRelationshipRouteChange = useCallback(
    (relationshipId: string, offset: PendingRelationshipRouteChange) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder) {
        return;
      }

      setPendingCanvasChanges((current) =>
        mergePendingRelationshipRoute(
          current,
          activeDiagram.id,
          selectedFolder.id,
          relationshipId,
          offset,
          activeDiagram.relationships,
        ),
      );
    },
    [activeDiagram, effectiveCanEdit, selectedFolder],
  );

  const stageCreateTable = useCallback(
    (formData: FormData) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder) {
        return;
      }

      const rawName = formData.get("name")?.toString().trim() ?? "";
      const rawDisplayName = formData.get("displayName")?.toString().trim() || null;

      if (!rawName) {
        showToast("테이블명을 입력해 주세요.", { variant: "error" });
        return;
      }

      const existingNames = new Set(
        (effectiveActiveDiagram?.tables ?? activeDiagram.tables).map((table) => table.name.toLowerCase()),
      );
      if (existingNames.has(rawName.toLowerCase())) {
        showToast("같은 업무에 이미 존재하는 테이블명입니다.", { variant: "error" });
        return;
      }

      const tableCount = (effectiveActiveDiagram?.tables ?? activeDiagram.tables).length;
      const tempId = `${TEMP_TABLE_ID_PREFIX}${Date.now()}-${tempEntitySequenceRef.current++}`;
      const columnIndex = tableCount % 3;
      const rowIndex = Math.floor(tableCount / 3);

      setPendingCanvasChanges((current) =>
        stagePendingTableCreation(current, activeDiagram.id, selectedFolder.id, {
          tempId,
          name: rawName,
          displayName: rawDisplayName,
          positionX: 80 + columnIndex * 340,
          positionY: 80 + rowIndex * 240,
          width: 260,
          height: 180,
          columns: [],
        }),
      );
    },
    [activeDiagram, effectiveActiveDiagram, effectiveCanEdit, selectedFolder, showToast],
  );

  const stageDuplicateTable = useCallback(
    (sourceTableId: string): string | null => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder) {
        return null;
      }

      if (isTempTableId(sourceTableId)) {
        showToast("아직 저장되지 않은 테이블은 상단 저장 버튼으로 먼저 저장한 뒤 복제할 수 있습니다.", { variant: "info" });
        return null;
      }

      const sourceTable = (effectiveActiveDiagram?.tables ?? activeDiagram.tables).find(
        (table) => table.id === sourceTableId,
      );
      if (!sourceTable) {
        return null;
      }

      const existingNames = new Set(
        (effectiveActiveDiagram?.tables ?? activeDiagram.tables).map((table) => table.name.toLowerCase()),
      );
      let suffix = 1;
      let nextName = `${sourceTable.name}_${suffix}`;
      while (existingNames.has(nextName.toLowerCase())) {
        suffix += 1;
        nextName = `${sourceTable.name}_${suffix}`;
      }

      const tempId = `${TEMP_TABLE_ID_PREFIX}${Date.now()}-${tempEntitySequenceRef.current++}`;
      setPendingCanvasChanges((current) =>
        stagePendingTableCreation(current, activeDiagram.id, selectedFolder.id, {
          tempId,
          name: nextName,
          displayName: sourceTable.displayName ? `${sourceTable.displayName}_${suffix}` : null,
          positionX: Math.max(24, Math.round(sourceTable.positionX + 36)),
          positionY: Math.max(24, Math.round(sourceTable.positionY + 36)),
          width: Math.round(sourceTable.width),
          height: Math.round(sourceTable.height),
          sourceTableId: sourceTable.id,
          columns: sourceTable.columns.map((column) => ({
            id: `${tempId}:col:${column.id}`,
            name: column.name,
            displayName: column.displayName,
            type: column.type,
            length: column.length,
            precision: column.precision,
            scale: column.scale,
            notNull: column.notNull,
            isPrimaryKey: column.isPrimaryKey,
            isUnique: column.isUnique,
            isIndexed: column.isIndexed,
          })),
        }),
      );

      return tempId;
    },
    [activeDiagram, effectiveActiveDiagram, effectiveCanEdit, selectedFolder, showToast],
  );

  const stageDeleteTables = useCallback(
    (tableIds: string[]) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder || tableIds.length === 0) {
        return;
      }

      setPendingCanvasChanges((current) =>
        stagePendingTableDeletions(current, activeDiagram.id, selectedFolder.id, tableIds, activeDiagram.relationships),
      );
      if (selection.tableId && tableIds.includes(selection.tableId)) {
        setSelection((current) => closeProjectTableSelection(current));
      }
    },
    [activeDiagram, effectiveCanEdit, selectedFolder, selection.tableId],
  );

  const stageCreateTextNote = useCallback(
    (point: { x: number; y: number }) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder) {
        return;
      }

      const tempId = `${TEMP_TEXT_NOTE_ID_PREFIX}${Date.now()}-${tempEntitySequenceRef.current++}`;
      setPendingCanvasChanges((current) =>
        stagePendingTextNoteCreation(current, activeDiagram.id, selectedFolder.id, {
          tempId,
          content: "텍스트",
          positionX: point.x,
          positionY: point.y,
          width: 220,
          height: 96,
          fontSize: 16,
        }),
      );
    },
    [activeDiagram, effectiveCanEdit, selectedFolder],
  );

  const stageTextNoteContentChange = useCallback(
    (textNoteId: string, content: string, fontSize: number) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder) {
        return;
      }

      setPendingCanvasChanges((current) =>
        mergePendingTextNoteContent(
          current,
          activeDiagram.id,
          selectedFolder.id,
          textNoteId,
          content,
          fontSize,
          activeDiagram.textNotes,
        ),
      );
    },
    [activeDiagram, effectiveCanEdit, selectedFolder],
  );

  const stageDeleteTextNote = useCallback(
    (textNoteId: string) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder) {
        return;
      }

      setPendingCanvasChanges((current) =>
        stagePendingTextNoteDeletion(current, activeDiagram.id, selectedFolder.id, textNoteId),
      );
    },
    [activeDiagram, effectiveCanEdit, selectedFolder],
  );

  const stageCreateRelationship = useCallback(
    (formData: FormData) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder) {
        return;
      }

      const foreignKeyTableId = formData.get("foreignKeyTableId")?.toString() ?? "";
      const referencedTableId = formData.get("referencedTableId")?.toString() ?? "";
      const foreignKeyColumnId = formData.get("foreignKeyColumnId")?.toString() ?? "";
      const referencedColumnId = formData.get("referencedColumnId")?.toString() ?? "";
      const relationshipType = (formData.get("relationshipType")?.toString() ?? "MANY_TO_ONE") as
        | "ONE_TO_ONE"
        | "MANY_TO_ONE"
        | "MANY_TO_MANY";

      if (isTempTableId(foreignKeyTableId) || isTempTableId(referencedTableId)) {
        showToast("새로 추가한 테이블에 관계를 연결하려면 먼저 상단 저장 버튼을 눌러 저장해 주세요.", { variant: "info" });
        return;
      }

      const tables = effectiveActiveDiagram?.tables ?? activeDiagram.tables;
      const fkTable = tables.find((table) => table.id === foreignKeyTableId);
      const refTable = tables.find((table) => table.id === referencedTableId);
      if (!fkTable || !refTable) {
        return;
      }

      const fkCol =
        fkTable.columns.find((col) => col.id === foreignKeyColumnId) ??
        fkTable.columns[0] ?? { id: foreignKeyColumnId || "pending-fk-col", name: formData.get("newForeignKeyColumnName")?.toString() || "fk" };
      const refCol =
        refTable.columns.find((col) => col.id === referencedColumnId) ??
        refTable.columns[0] ?? { id: referencedColumnId || "pending-ref-col", name: "id" };

      const payload: Record<string, string> = {};
      formData.forEach((value, key) => {
        if (typeof value === "string") {
          payload[key] = value;
        }
      });

      const tempId = `${TEMP_RELATIONSHIP_ID_PREFIX}${Date.now()}-${tempEntitySequenceRef.current++}`;
      setPendingCanvasChanges((current) =>
        stagePendingRelationshipCreation(current, activeDiagram.id, selectedFolder.id, {
          tempId,
          relationshipType,
          foreignKeyTableId,
          foreignKeyColumnId: fkCol.id,
          referencedTableId,
          referencedColumnId: refCol.id,
          payload,
          foreignKeyTable: { id: fkTable.id, name: fkTable.name, displayName: fkTable.displayName },
          foreignKeyColumn: { id: fkCol.id, name: fkCol.name },
          referencedTable: { id: refTable.id, name: refTable.name, displayName: refTable.displayName },
          referencedColumn: { id: refCol.id, name: refCol.name },
        }),
      );
    },
    [activeDiagram, effectiveActiveDiagram, effectiveCanEdit, selectedFolder, showToast],
  );

  const stageDeleteRelationship = useCallback(
    (relationshipId: string) => {
      if (!effectiveCanEdit || !activeDiagram || !selectedFolder) {
        return;
      }

      setPendingCanvasChanges((current) =>
        stagePendingRelationshipDeletion(current, activeDiagram.id, selectedFolder.id, relationshipId),
      );
    },
    [activeDiagram, effectiveCanEdit, selectedFolder],
  );

  const savePendingCanvasChanges = useCallback(async (): Promise<boolean> => {
    if (!effectiveCanEdit || !activePendingCanvasChanges || !hasPendingCanvasChanges(activePendingCanvasChanges)) {
      return true;
    }

    if (isSavingCanvasChangesRef.current) {
      return false;
    }

    const snapshotToSave: PendingCanvasChanges = {
      diagramId: activePendingCanvasChanges.diagramId,
      folderId: activePendingCanvasChanges.folderId,
      tables: { ...activePendingCanvasChanges.tables },
      createdTables: [...activePendingCanvasChanges.createdTables],
      deletedTableIds: [...activePendingCanvasChanges.deletedTableIds],
      textNotes: { ...activePendingCanvasChanges.textNotes },
      createdTextNotes: [...activePendingCanvasChanges.createdTextNotes],
      deletedTextNoteIds: [...activePendingCanvasChanges.deletedTextNoteIds],
      relationships: { ...activePendingCanvasChanges.relationships },
      createdRelationships: [...activePendingCanvasChanges.createdRelationships],
      deletedRelationshipIds: [...activePendingCanvasChanges.deletedRelationshipIds],
    };
    const includesStructuralChanges = hasPendingStructuralCanvasChanges(snapshotToSave);
    const deletedTableIdSet = new Set(snapshotToSave.deletedTableIds);
    const baselineRelationships = activeDiagram?.relationships ?? [];

    isSavingCanvasChangesRef.current = true;
    setIsSavingCanvasChanges(true);

    try {
      await trackProjectSave(
        projectId,
        async () => {
          // 10분 편집권 토큰은 일괄 저장 시작 시 1회 확보해 모든 배치 요청에 공통으로 첨부한다.
          const lockProbeFormData = new FormData();
          lockProbeFormData.set("folderId", snapshotToSave.folderId);
          lockProbeFormData.set("diagramId", snapshotToSave.diagramId);
          const editLockToken = await markFolderEditingFromFormData(lockProbeFormData);

          // 1. 관계선 삭제 (삭제 예정 테이블에 연결된 관계선은 테이블 삭제 시 cascade되므로 제외)
          for (const relationshipId of snapshotToSave.deletedRelationshipIds) {
            const baselineRel = baselineRelationships.find((rel) => rel.id === relationshipId);
            if (
              baselineRel &&
              (deletedTableIdSet.has(baselineRel.foreignKeyTableId) || deletedTableIdSet.has(baselineRel.referencedTableId))
            ) {
              continue;
            }

            const formData = new FormData();
            formData.set("projectId", projectId);
            formData.set("folderId", snapshotToSave.folderId);
            formData.set("relationshipId", relationshipId);
            formData.set("panelMode", "1");
            formData.set("returnTo", `/projects/${projectId}?folderId=${snapshotToSave.folderId}`);
            if (editLockToken) {
              formData.set("editLockToken", editLockToken);
            }
            await deleteRelationshipAction(formData);
          }

          // 2. 테이블 삭제
          for (const tableId of snapshotToSave.deletedTableIds) {
            const formData = new FormData();
            formData.set("projectId", projectId);
            formData.set("folderId", snapshotToSave.folderId);
            formData.set("diagramId", snapshotToSave.diagramId);
            formData.set("tableId", tableId);
            formData.set("confirmed", "on");
            formData.set("panelMode", "1");
            if (editLockToken) {
              formData.set("editLockToken", editLockToken);
            }
            await deleteTableAction(formData);
          }

          // 3. 텍스트 오브젝트 삭제
          for (const textNoteId of snapshotToSave.deletedTextNoteIds) {
            const formData = new FormData();
            formData.set("projectId", projectId);
            formData.set("folderId", snapshotToSave.folderId);
            formData.set("diagramId", snapshotToSave.diagramId);
            formData.set("textNoteId", textNoteId);
            if (editLockToken) {
              formData.set("editLockToken", editLockToken);
            }
            await deleteTextNoteAction(formData);
          }

          // 4. 새 테이블 생성 및 복제
          const createdTablePositionAdjustments: Array<{
            tableId: string;
            positionX: number;
            positionY: number;
            width: number;
            height: number;
          }> = [];

          for (const createdTable of snapshotToSave.createdTables) {
            if (createdTable.sourceTableId) {
              const formData = new FormData();
              formData.set("projectId", projectId);
              formData.set("folderId", snapshotToSave.folderId);
              formData.set("diagramId", snapshotToSave.diagramId);
              formData.set("tableId", createdTable.sourceTableId);
              formData.set("panelMode", "1");
              if (editLockToken) {
                formData.set("editLockToken", editLockToken);
              }
              const result = await duplicateTableAction(formData);
              const duplicatedId =
                result && typeof result === "object" && "duplicatedTableId" in result && typeof result.duplicatedTableId === "string"
                  ? result.duplicatedTableId
                  : null;
              if (duplicatedId) {
                createdTablePositionAdjustments.push({
                  tableId: duplicatedId,
                  positionX: createdTable.positionX,
                  positionY: createdTable.positionY,
                  width: createdTable.width,
                  height: createdTable.height,
                });
              }
              continue;
            }

            const formData = new FormData();
            formData.set("projectId", projectId);
            formData.set("folderId", snapshotToSave.folderId);
            formData.set("diagramId", snapshotToSave.diagramId);
            formData.set("name", createdTable.name);
            if (createdTable.displayName) {
              formData.set("displayName", createdTable.displayName);
            }
            formData.set("panelMode", "1");
            if (editLockToken) {
              formData.set("editLockToken", editLockToken);
            }
            const result = await createTableAction(formData);
            const createdId =
              result && typeof result === "object" && "createdTableId" in result && typeof result.createdTableId === "string"
                ? result.createdTableId
                : null;
            if (createdId) {
              createdTablePositionAdjustments.push({
                tableId: createdId,
                positionX: createdTable.positionX,
                positionY: createdTable.positionY,
                width: createdTable.width,
                height: createdTable.height,
              });
            }
          }

          // 5. 기존 테이블 + 새로 생성된 테이블 위치/크기 배치 저장
          const tableEntries = [
            ...Object.entries(snapshotToSave.tables)
              .filter(([tableId]) => !deletedTableIdSet.has(tableId))
              .map(([tableId, layout]) => ({
                tableId,
                positionX: layout.positionX,
                positionY: layout.positionY,
                width: layout.width,
                height: layout.height,
              })),
            ...createdTablePositionAdjustments,
          ];
          if (tableEntries.length > 0) {
            const formData = new FormData();
            formData.set("projectId", projectId);
            formData.set("folderId", snapshotToSave.folderId);
            formData.set("diagramId", snapshotToSave.diagramId);
            if (editLockToken) {
              formData.set("editLockToken", editLockToken);
            }
            formData.set("tables", JSON.stringify(tableEntries));
            await updateTablePositionsAction(formData);
          }

          // 6. 새 관계선 생성
          for (const createdRelationship of snapshotToSave.createdRelationships) {
            const formData = new FormData();
            for (const [key, value] of Object.entries(createdRelationship.payload)) {
              formData.set(key, value);
            }
            if (editLockToken) {
              formData.set("editLockToken", editLockToken);
            }
            await createRelationshipAction(formData);
          }

          // 7. 기존 관계선 경로 오프셋 저장
          for (const [relationshipId, offset] of Object.entries(snapshotToSave.relationships)) {
            const formData = new FormData();
            formData.set("projectId", projectId);
            formData.set("folderId", snapshotToSave.folderId);
            formData.set("relationshipId", relationshipId);
            formData.set("bendOffsetX", String(offset.x));
            formData.set("bendOffsetY", String(offset.y));
            formData.set("sourceOffsetY", String(offset.sourceY));
            formData.set("targetOffsetX", String(offset.targetX));
            formData.set("targetOffsetY", String(offset.targetY));
            formData.set("targetCornerOffsetY", String(offset.targetCornerY));
            formData.set("routeWaypoints", offset.waypoints ? JSON.stringify(offset.waypoints) : "");
            formData.set("panelMode", "1");
            formData.set(
              "returnTo",
              `/projects/${projectId}?folderId=${snapshotToSave.folderId}&relationshipId=${relationshipId}`,
            );
            if (editLockToken) {
              formData.set("editLockToken", editLockToken);
            }
            await updateRelationshipRouteAction(formData);
          }

          // 8. 새 텍스트 오브젝트 생성
          for (const createdNote of snapshotToSave.createdTextNotes) {
            const formData = new FormData();
            formData.set("projectId", projectId);
            formData.set("folderId", snapshotToSave.folderId);
            formData.set("diagramId", snapshotToSave.diagramId);
            formData.set("content", createdNote.content);
            formData.set("positionX", String(createdNote.positionX));
            formData.set("positionY", String(createdNote.positionY));
            formData.set("width", String(createdNote.width));
            formData.set("height", String(createdNote.height));
            formData.set("fontSize", String(createdNote.fontSize));
            if (editLockToken) {
              formData.set("editLockToken", editLockToken);
            }
            await createTextNoteAction(formData);
          }

          // 9. 기존 텍스트 오브젝트 위치/크기/내용 수정
          for (const [textNoteId, change] of Object.entries(snapshotToSave.textNotes)) {
            const formData = new FormData();
            formData.set("projectId", projectId);
            formData.set("folderId", snapshotToSave.folderId);
            formData.set("diagramId", snapshotToSave.diagramId);
            formData.set("textNoteId", textNoteId);
            if (change.positionX !== undefined) {
              formData.set("positionX", String(change.positionX));
            }
            if (change.positionY !== undefined) {
              formData.set("positionY", String(change.positionY));
            }
            if (change.width !== undefined) {
              formData.set("width", String(change.width));
            }
            if (change.height !== undefined) {
              formData.set("height", String(change.height));
            }
            if (change.content !== undefined) {
              formData.set("content", change.content);
            }
            if (change.fontSize !== undefined) {
              formData.set("fontSize", String(change.fontSize));
            }
            if (editLockToken) {
              formData.set("editLockToken", editLockToken);
            }
            await updateTextNoteAction(formData);
          }
        },
        {
          diagramId: snapshotToSave.diagramId,
          folderId: snapshotToSave.folderId,
          operation: "CANVAS_LAYOUT_BATCH_SAVE",
          targetId: snapshotToSave.diagramId,
          targetType: "DIAGRAM",
        },
      );

      setPendingCanvasChanges((current) => subtractSavedCanvasChanges(current, snapshotToSave));

      if (includesStructuralChanges) {
        // 생성·삭제가 포함된 경우 서버가 발급한 실제 ID와 관계를 반영하기 위해 다이어그램을 재조회한다.
        await reloadSelectedFolderDiagramRef.current?.();
      } else {
        // 레이아웃 변경만 있는 경우 추가 API 왕복 없이 로컬 폴더 캐시에 즉시 반영한다.
        setProjectFolders((currentFolders) =>
          currentFolders.map((folder) => {
            if (folder.id !== snapshotToSave.folderId) {
              return folder;
            }

            return {
              ...folder,
              latestUpdatedAt: new Date().toISOString(),
              diagrams: folder.diagrams.map((diagram) =>
                diagram.id === snapshotToSave.diagramId ? applyPendingChangesToDiagram(diagram, snapshotToSave) : diagram,
              ),
            };
          }),
        );
      }

      return true;
    } catch (error) {
      showToast(getProjectSaveFailureMessage(error, "캔버스 변경사항을 저장하지 못했습니다. 다시 시도해 주세요."), {
        variant: "error",
      });
      return false;
    } finally {
      isSavingCanvasChangesRef.current = false;
      setIsSavingCanvasChanges(false);
    }
  }, [
    activeDiagram?.relationships,
    activePendingCanvasChanges,
    createRelationshipAction,
    createTableAction,
    createTextNoteAction,
    deleteRelationshipAction,
    deleteTableAction,
    deleteTextNoteAction,
    duplicateTableAction,
    effectiveCanEdit,
    markFolderEditingFromFormData,
    projectId,
    showToast,
    updateRelationshipRouteAction,
    updateTablePositionsAction,
    updateTextNoteAction,
  ]);

  useEffect(() => {
    if (!effectiveCanEdit || !hasUnsavedCanvasChanges) {
      return;
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [effectiveCanEdit, hasUnsavedCanvasChanges]);

  useEffect(() => {
    if (!effectiveCanEdit) {
      return;
    }

    function handleSaveShortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "s") {
        return;
      }

      // 테이블 편집 레이어 등 입력 필드에서 작업 중일 때는 브라우저 기본 저장만 막거나 간섭을 피한다.
      if (selection.isTableDetailsOpen) {
        return;
      }

      event.preventDefault();

      if (hasUnsavedCanvasChanges && !isSavingCanvasChangesRef.current) {
        void savePendingCanvasChanges();
      }
    }

    window.addEventListener("keydown", handleSaveShortcut);
    return () => {
      window.removeEventListener("keydown", handleSaveShortcut);
    };
  }, [effectiveCanEdit, hasUnsavedCanvasChanges, savePendingCanvasChanges, selection.isTableDetailsOpen]);

  useEffect(() => {
    function handleCanvasNavigationRequest(event: Event) {
      if (!effectiveCanEdit || !hasUnsavedCanvasChanges) {
        return;
      }

      const detail = (event as CustomEvent<{ proceed?: () => void }>).detail;
      if (typeof detail?.proceed !== "function") {
        return;
      }

      event.preventDefault();
      setPendingNavigationAction(() => detail.proceed);
    }

    window.addEventListener("weberd:request-canvas-navigation", handleCanvasNavigationRequest);
    return () => {
      window.removeEventListener("weberd:request-canvas-navigation", handleCanvasNavigationRequest);
    };
  }, [effectiveCanEdit, hasUnsavedCanvasChanges]);

  function commitSelectionUpdate(nextSelection: ProjectSelectionState, historyMode: ProjectSelectionHistoryMode = "none") {
    const isChangingFolder = Boolean(nextSelection.folderId && nextSelection.folderId !== selection.folderId);
    const nextFolder = nextSelection.folderId
      ? projectFolders.find((folder) => folder.id === nextSelection.folderId)
      : null;
    const shouldRevalidateFolderErd = nextFolder
      ? isChangingFolder && nextFolder.isErdLoaded !== false
      : false;

    if (isChangingFolder) {
      setPendingCanvasChanges(null);
      setCanvasResetRevision((current) => current + 1);
    }

    if (isChangingFolder && nextFolder?.isErdLoaded === false) {
      startCanvasLoading();
      setFolderLoadError(null);
    }

    setSearchKeyword("");
    setSelection(nextSelection);
    writeStoredProjectSelection(projectId, nextSelection);
    if (shouldRevalidateFolderErd && nextFolder) {
      void revalidateSelectedFolderErd(nextFolder);
    }
    if (historyMode === "none") {
      return;
    }

    const nextUrl = buildProjectSelectionUrl(selectionBasePath ?? `/projects/${projectId}`, nextSelection);
    window.history.pushState(null, "", nextUrl);
  }

  function updateSelection(nextSelection: ProjectSelectionState, historyMode: ProjectSelectionHistoryMode = "none") {
    const isChangingFolder = Boolean(nextSelection.folderId && nextSelection.folderId !== selection.folderId);

    // 미저장 캔버스 변경사항이 있는 상태에서 다른 업무 폴더로 이동하면 확인 모달을 먼저 띄운다.
    if (effectiveCanEdit && isChangingFolder && hasUnsavedCanvasChanges) {
      setPendingNavigationAction(() => () => commitSelectionUpdate(nextSelection, historyMode));
      return;
    }

    commitSelectionUpdate(nextSelection, historyMode);
  }

  // 좌측 업무 폴더 목록·검색 결과에서 테이블을 단일 클릭하면 상세 모달을 열지 않고 캔버스에서 해당 테이블 1개만 선택한다.
  function openProjectTableDetailsFromList(folderId: string, tableId: string) {
    logProjectTableDetailDebug("workspace.listSelectTable", {
      folderId,
      tableId,
    });
    setTableSelectionRevision((current) => current + 1);
    updateSelection({ folderId, isTableDetailsOpen: false, tableId }, "none");
  }

  // 좌측 업무 폴더 목록·검색 결과에서 테이블을 더블클릭하면 해당 테이블의 상세 모달을 연다.
  function openProjectTableDetailsModalFromList(folderId: string, tableId: string) {
    if (isTempTableId(tableId)) {
      showToast("상단 저장 버튼을 눌러 테이블을 먼저 저장한 뒤 상세 정보를 편집할 수 있습니다.", { variant: "info" });
      return;
    }

    logProjectTableDetailDebug("workspace.listOpenTableDetails", {
      folderId,
      tableId,
    });
    setTableSelectionRevision((current) => current + 1);
    updateSelection({ folderId, isTableDetailsOpen: true, tableId }, "none");
  }

  // 엔티티 상세 모달을 닫을 때 URL에 남아 있는 tableId 및 상세 탭 쿼리 파라미터를 제거한다.
  function closeProjectTableManagementModal() {
    updateSelection(closeProjectTableSelection(selection), "none");

    if (typeof window === "undefined") {
      return;
    }

    const currentUrl = new URL(window.location.href);
    const hasDetailParams =
      currentUrl.searchParams.has("tableId") ||
      currentUrl.searchParams.has("tab") ||
      currentUrl.searchParams.has("columnId") ||
      currentUrl.searchParams.has("relationshipId");

    if (!hasDetailParams) {
      return;
    }

    currentUrl.searchParams.delete("tableId");
    currentUrl.searchParams.delete("tab");
    currentUrl.searchParams.delete("columnId");
    currentUrl.searchParams.delete("relationshipId");

    const cleanedSearch = currentUrl.searchParams.toString();
    const cleanedUrl = `${currentUrl.pathname}${cleanedSearch ? `?${cleanedSearch}` : ""}${currentUrl.hash}`;
    window.history.replaceState(null, "", cleanedUrl);
  }

  async function handleCreateFolderAction(formData: FormData) {
    const createdFolder = await createFolderAction(formData);

    if (!isProjectFolder(createdFolder)) {
      return;
    }

    setProjectFolders((currentFolders) => sortProjectFoldersByName([...currentFolders, createdFolder]));
    updateSelection({ folderId: createdFolder.id }, "none");
    setIsCreateFolderPanelOpen(false);
  }

  function retrySelectedFolderLoad() {
    if (!selectedFolder) {
      return;
    }

    setFolderLoadError(null);
    startCanvasLoading();
    setFolderLoadRetryKey((current) => current + 1);
  }

  async function releaseCurrentFolderEditLock() {
    if (!presenceApiPath || !selectedFolder) {
      return;
    }

    updateSelection({ folderId: selectedFolder.id }, "none");
    await fetch(`${presenceApiPath}?folderId=${encodeURIComponent(selectedFolder.id)}`, {
      cache: "no-store",
      method: "DELETE",
    }).catch(() => undefined);
    void refreshPresenceSnapshot();
  }

  function startCanvasLoading() {
    setFolderLoadError(null);

    if (canvasLoadingStartedAtRef.current === null) {
      canvasLoadingStartedAtRef.current = performance.now();
    }

    if (canvasLoadingTimeoutRef.current) {
      window.clearTimeout(canvasLoadingTimeoutRef.current);
      canvasLoadingTimeoutRef.current = null;
    }

    setIsCanvasLoading(true);
  }

  function finishCanvasLoading() {
    const startedAt = canvasLoadingStartedAtRef.current ?? performance.now();
    const remainingDelay = Math.max(0, CANVAS_LOADING_MIN_VISIBLE_MS - (performance.now() - startedAt));

    if (canvasLoadingTimeoutRef.current) {
      window.clearTimeout(canvasLoadingTimeoutRef.current);
    }

    canvasLoadingTimeoutRef.current = window.setTimeout(() => {
      setIsCanvasLoading(false);
      canvasLoadingStartedAtRef.current = null;
      canvasLoadingTimeoutRef.current = null;
    }, remainingDelay);
  }

  function updateProjectTableColumns(
    tableId: string,
    columns: TableManagementColumnData[],
    clickhouseOrderByColumnIds?: string[],
  ) {
    setProjectFolders((currentFolders) =>
      currentFolders.map((folder) => ({
        ...folder,
        diagrams: folder.diagrams.map((diagram) => ({
          ...diagram,
          tables: diagram.tables.map((table) => {
            if (table.id !== tableId) {
              return table;
            }

            const tableConstraints = table.constraints ?? [];
            const tableClickHouseOrderByKeys = table.clickhouseOrderByKeys ?? [];

            return {
              ...table,
              _count: {
                ...table._count,
                columns: columns.length,
              },
              columns: columns.map((column) => toProjectColumnFromTableManagementColumn(column, table)),
              constraints: tableConstraints.map((constraint) => updateConstraintColumnNames(constraint, columns)),
              clickhouseOrderByKeys:
                clickhouseOrderByColumnIds !== undefined
                  ? clickhouseOrderByColumnIds
                      .map((columnId, index) => {
                        const column = columns.find((candidate) => candidate.id === columnId);

                        if (!column) {
                          return null;
                        }

                        return {
                          columnId,
                          sortOrder: index + 1,
                          column: {
                            id: column.id,
                            name: column.name,
                          },
                        };
                      })
                      .filter((key): key is NonNullable<ProjectTable["clickhouseOrderByKeys"]>[number] => Boolean(key))
                  : tableClickHouseOrderByKeys
                      .filter((key) => columns.some((column) => column.id === key.columnId))
                      .map((key) => {
                        const column = columns.find((candidate) => candidate.id === key.columnId);

                        return {
                          ...key,
                          column: {
                            ...key.column,
                            name: column?.name ?? key.column.name,
                          },
                        };
                      }),
            };
          }),
          relationships: diagram.relationships.map((relationship) => updateRelationshipColumnNames(relationship, columns)),
        })),
      })),
    );
  }

  function updateProjectTableConstraints(tableId: string, constraints: TableManagementConstraintData[]) {
    const constraintColumnFlags = getConstraintColumnFlags(constraints);

    setProjectFolders((currentFolders) =>
      currentFolders.map((folder) => ({
        ...folder,
        diagrams: folder.diagrams.map((diagram) => ({
          ...diagram,
          tables: diagram.tables.map((table) =>
            table.id === tableId
              ? {
                  ...table,
                  constraints: constraints.map((constraint) => toProjectConstraintFromTableManagementConstraint(constraint)),
                  columns: table.columns.map((column) => updateProjectColumnKeyFlags(column, constraintColumnFlags)),
                }
              : table,
          ),
        })),
      })),
    );
  }

  function updateProjectTableDetails(tableId: string, tableDetails: TableManagementTableDetails) {
    setProjectFolders((currentFolders) =>
      currentFolders.map((folder) => ({
        ...folder,
        diagrams: folder.diagrams.map((diagram) => ({
          ...diagram,
          tables: diagram.tables.map((table) =>
            table.id === tableId
              ? {
                  ...table,
                  description: tableDetails.description,
                  displayName: tableDetails.displayName || null,
                  name: tableDetails.name,
                  secondaryName: tableDetails.auxiliaryName || null,
                }
              : table,
          ),
        })),
      })),
    );
  }

  async function revalidateSelectedFolderErd(folder: ProjectFolder) {
    try {
      const loadedFolder = await fetchFolderErd(folder);

      if (!loadedFolder) {
        return;
      }

      setProjectFolders((currentFolders) =>
        replaceProjectFolderPreservingTableDetails(currentFolders, loadedFolder),
      );
    } catch (error) {
      setFolderLoadError(error instanceof Error ? error.message : "업무 ERD를 불러오지 못했습니다.");
    }
  }

  const reloadSelectedFolderDiagram = useCallback(async () => {
    if (!selectedFolder) {
      return;
    }

    const loadedFolder = await fetchFolderErd(selectedFolder);

    if (!loadedFolder) {
      return;
    }

    setProjectFolders((currentFolders) =>
      replaceProjectFolderPreservingTableDetails(currentFolders, loadedFolder),
    );
  }, [fetchFolderErd, selectedFolder]);

  useEffect(() => {
    reloadSelectedFolderDiagramRef.current = reloadSelectedFolderDiagram;
  }, [reloadSelectedFolderDiagram]);

  useEffect(() => {
    if (!isCanvasLoading) {
      return;
    }

    if (selectedFolder?.isErdLoaded === false) {
      return;
    }

    finishCanvasLoading();

    return () => {
      if (canvasLoadingTimeoutRef.current) {
        window.clearTimeout(canvasLoadingTimeoutRef.current);
        canvasLoadingTimeoutRef.current = null;
      }
    };
  }, [activeDiagram?.id, isCanvasLoading, selectedFolder?.isErdLoaded]);

  useEffect(() => {
    if (!selectedFolder || selectedFolder.isErdLoaded !== false) {
      return;
    }

    const abortController = new AbortController();
    startCanvasLoading();

    fetchFolderErd(selectedFolder, abortController.signal)
      .then((loadedFolder) => {
        if (!loadedFolder) {
          finishCanvasLoading();
          return;
        }

        setProjectFolders((currentFolders) =>
          replaceProjectFolderPreservingTableDetails(currentFolders, loadedFolder),
        );
        finishCanvasLoading();
      })
      .catch((error: Error) => {
        if (abortController.signal.aborted) {
          return;
        }

        setFolderLoadError(error.message || "업무 ERD를 불러오지 못했습니다.");
        finishCanvasLoading();
      });

    return () => {
      abortController.abort();
    };
  }, [fetchFolderErd, folderLoadRetryKey, selectedFolder]);

  useEffect(() => {
    if (!hasProjectSearch) {
      return;
    }

    const abortController = new AbortController();
    const timeoutId = window.setTimeout(() => {
      setIsSearchLoading(true);
      void fetch(`${projectSearchApiPath}?query=${encodeURIComponent(normalizedSearchKeyword)}`, {
        cache: "no-store",
        signal: abortController.signal,
      })
        .then((response) => response.json())
        .then((payload) => {
          if (abortController.signal.aborted) {
            return;
          }

          const groups: Array<{ folderName: string; folderId: string; matches: SearchMatch[] }> = Array.isArray(payload?.groups)
            ? payload.groups
            : [];
          const resultCount = typeof payload?.resultCount === "number"
            ? payload.resultCount
            : groups.reduce((total, group) => total + (Array.isArray(group.matches) ? group.matches.length : 0), 0);

          setFetchedSearchResultGroups(groups);
          setFetchedSearchResultCount(resultCount);
        })
        .catch(() => {
          if (!abortController.signal.aborted) {
            setFetchedSearchResultGroups([]);
            setFetchedSearchResultCount(0);
          }
        })
        .finally(() => {
          if (!abortController.signal.aborted) {
            setIsSearchLoading(false);
          }
        });
    }, 180);

    return () => {
      window.clearTimeout(timeoutId);
      abortController.abort();
    };
  }, [hasProjectSearch, normalizedSearchKeyword, projectSearchApiPath]);

  useEffect(() => {
    function restoreInitialStoredSelection() {
      const storedSelection = readStoredProjectSelection(projectId);
      const nextSelection = consumeProjectListEntry(window.localStorage, projectId)
        ? stripProjectTableDetailSelection(storedSelection)
        : storedSelection;

      setSelection(nextSelection);
      writeStoredProjectSelection(projectId, nextSelection);
    }

    function syncSelectionFromInitialQuery() {
      const querySelection = getInitialProjectSelectionFromQuery({
        adding: initialQueryAdding,
        columnId: initialQueryColumnId,
        folderId: initialQueryFolderId,
        relationshipId: initialQueryRelationshipId,
        search: initialQuerySearch,
        tab: initialQueryTab,
        tableId: initialQueryTableId,
      });
      setSearchKeyword(initialQuerySearch?.trim() ?? "");

      if (hasProjectSelectionQuery(querySelection)) {
        setSelection(querySelection);
        writeStoredProjectSelection(projectId, querySelection);
        return;
      }

      restoreInitialStoredSelection();
    }

    syncSelectionFromInitialQuery();

    const restoreSelection = () => {
      const params = new URLSearchParams(window.location.search);
      const querySelection = readProjectSelectionFromQuery(window.location.search);
      setSearchKeyword(params.get("search")?.trim() ?? "");
      setSelection(hasProjectSelectionQuery(querySelection) ? querySelection : readStoredProjectSelection(projectId));
    };

    window.addEventListener("popstate", restoreSelection);

    return () => {
      window.removeEventListener("popstate", restoreSelection);
    };
  }, [
    initialQueryAdding,
    initialQueryColumnId,
    initialQueryFolderId,
    initialQueryRelationshipId,
    initialQuerySearch,
    initialQueryTab,
    initialQueryTableId,
    projectId,
  ]);

  return (
    <>
      {effectiveCanEdit && canvasSaveSlotRoot
        ? createPortal(
            <CanvasSaveButton
              hasUnsavedChanges={hasUnsavedCanvasChanges}
              isSaving={isSavingCanvasChanges}
              onSave={() => {
                void savePendingCanvasChanges();
              }}
            />,
            canvasSaveSlotRoot,
          )
        : null}
      {mobileDockRoot
        ? createPortal(
            <ProjectMobileWorkspaceDock
              canCreateFolder={effectiveCanEdit}
              folders={folderTreeItems}
              isWorkspaceLayerOpen={isMobileWorkspaceLayerOpen}
              selectedFolderId={selectedFolder?.id}
              selectedTableId={selectedTable?.id}
              onCreateFolder={() => setIsCreateFolderPanelOpen((current) => !current)}
              onCloseWorkspaceLayer={() => setIsMobileWorkspaceLayerOpen(false)}
              onOpenWorkspaceLayer={() => setIsMobileWorkspaceLayerOpen(true)}
              onSelectFolder={(folderId) => {
                updateSelection({ folderId }, "none");
                setIsMobileWorkspaceLayerOpen(false);
              }}
              onSelectTable={(folderId, tableId) => {
                openProjectTableDetailsFromList(folderId, tableId);
                setIsMobileWorkspaceLayerOpen(false);
              }}
            />,
            mobileDockRoot,
          )
        : null}
      <ProjectEditorWorkspace
        collapsedFolderItems={folderTreeItems.map((folder) => ({
          id: folder.id,
          name: folder.name,
        }))}
        selectedFolderId={selectedFolder?.id}
        onSelectCollapsedFolder={(folderId) => updateSelection({ folderId }, "none")}
        sidebarHeader={
          <div>
            {shouldShowSidebarActions ? (
              <div className="relative">
                <div className={`grid min-w-0 flex-1 gap-2 ${effectiveCanEdit ? "grid-cols-2" : "grid-cols-1"}`}>
                  {effectiveCanEdit ? (
                    <button
                      aria-expanded={isCreateFolderPanelOpen}
                      aria-label="새 업무 폴더"
                      className={`inline-flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-semibold transition ${
                        isCreateFolderPanelOpen
                          ? "bg-accent-muted text-accent"
                          : "bg-accent text-white hover:bg-accent-hover"
                      }`}
                      title="새 업무 폴더"
                      type="button"
                      onClick={() => setIsCreateFolderPanelOpen((current) => !current)}
                    >
                      <FolderPlus size={14} aria-hidden />
                      업무
                    </button>
                  ) : null}
                  <UnsavedCanvasChangesDialog
        isOpen={pendingNavigationAction !== null}
        isSaving={isSavingCanvasChanges}
        onCancel={() => setPendingNavigationAction(null)}
        onDiscardAndMove={() => {
          const nextAction = pendingNavigationAction;
          setPendingNavigationAction(null);
          setPendingCanvasChanges(null);
          setCanvasResetRevision((current) => current + 1);
          nextAction?.();
        }}
        onSaveAndMove={() => {
          const nextAction = pendingNavigationAction;
          void savePendingCanvasChanges().then((saved) => {
            if (!saved) {
              return;
            }

            setPendingNavigationAction(null);
            nextAction?.();
          });
        }}
      />
      {enableDdlExport ? (
                    <button
                      aria-label="현재 업무 DDL 생성"
                      className="inline-flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-md border border-border-subtle bg-surface px-2 text-xs font-semibold text-text-secondary hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-surface disabled:hover:text-text-secondary"
                      disabled={selectedFolderTableCount === 0 || !selectedFolder || isDdlExportLoading}
                      title={selectedFolderTableCount === 0 ? "선택된 업무에 테이블이 없습니다." : isDdlExportLoading ? "DDL 데이터를 불러오는 중입니다." : "현재 업무 DDL 생성"}
                      type="button"
                      onClick={async () => {
                        if (!selectedFolder) {
                          return;
                        }

                        if (ddlExportFolderId === selectedFolder.id) {
                          setIsDdlExportDialogOpen(true);
                          return;
                        }

                        await fetchDdlExportTables(selectedFolder.id);
                        setIsDdlExportDialogOpen(true);
                      }}
                    >
                      <FileCode2 size={14} aria-hidden />
                      {effectiveCanEdit ? "DDL" : "DDL 스크립트 생성"}
                    </button>
                  ) : null}
                </div>

                {effectiveCanEdit && isCreateFolderPanelOpen ? (
                  <CreateFolderPanel
                    action={handleCreateFolderAction}
                    className="absolute left-[calc(100%+0.75rem)] top-0 z-30 w-72 rounded-md border border-border-subtle bg-surface p-3 shadow-lg"
                    isFirstFolder={projectFolders.length === 0}
                    projectId={projectId}
                    onClose={() => setIsCreateFolderPanelOpen(false)}
                  />
                ) : null}
              </div>
            ) : null}
            <label className={`${shouldShowSidebarActions ? "mt-2" : ""} flex h-8 w-auto min-w-0 items-center rounded-md border border-border-subtle bg-surface px-2 text-xs text-text-muted focus-within:border-accent`}>
              <Search size={14} aria-hidden className="shrink-0" />
              <span className="sr-only">테이블 또는 컬럼 검색</span>
              <input
                aria-label="테이블 또는 컬럼 검색"
                autoComplete="off"
                className="h-full min-w-0 flex-1 bg-transparent pl-2 pr-6 text-xs text-text-primary outline-none placeholder:text-text-muted"
                onChange={(event) => setSearchKeyword(event.currentTarget.value)}
                placeholder="테이블 검색"
                type="search"
                value={searchKeyword}
              />
              {searchKeyword ? (
                <button
                  aria-label="검색어 지우기"
                  className="-mr-1 rounded-sm p-0.5 text-text-muted hover:bg-surface-muted hover:text-text-primary"
                  type="button"
                  onClick={() => setSearchKeyword("")}
                >
                  <X size={13} aria-hidden />
                </button>
              ) : null}
            </label>
          </div>
        }
        sidebarBody={
          hasProjectSearch ? (
            <SearchResults
              groups={searchResultGroups}
              isLoading={isSearchResultLoading}
              onOpenTableDetails={openProjectTableDetailsModalFromList}
              onSelectFolder={(folderId) => updateSelection({ folderId }, "none")}
              onSelectTable={openProjectTableDetailsFromList}
              searchKeyword={searchKeyword}
              searchResultCount={searchResultCount}
            />
          ) : (
            <ProjectFolderTree
              canEdit={effectiveCanEdit}
              createTableAction={stageCreateTable}
              deleteFolderAction={withCurrentEditLockTokenVoidFormAction(deleteFolderAction)}
              folders={folderTreeItems}
              onOpenTableDetails={openProjectTableDetailsModalFromList}
              onSelectFolder={(folderId) => updateSelection({ folderId }, "none")}
              onSelectTable={openProjectTableDetailsFromList}
              projectId={projectId}
              selectedFolderId={selectedFolder?.id}
              selectedTableId={selectedTable?.id}
              updateFolderAction={withCurrentEditLockTokenVoidFormAction(updateFolderAction)}
            />
          )
        }
      >
        <CanvasZoomController
          activeDiagramId={effectiveActiveDiagram?.id ?? null}
          canEdit={effectiveCanEdit}
          canResizeTables={canResizeTables}
          canvasResetRevision={canvasResetRevision}
          diagram={effectiveActiveDiagram}
          errorMessage={folderLoadError ?? tableDetailError ?? errorMessage}
          folderId={selectedFolder?.id ?? null}
          initialAddingColumn={initialQueryAdding === "1"}
          isCanvasLoading={isCanvasLoading}
          isTableManagementLoading={shouldShowTableManagementLoading}
          projectDbmsType={projectDbmsType}
          projectId={projectId}
          currentFolderPresence={presenceSnapshot.currentFolder}
          currentFolderEditLock={presenceSnapshot.folderEditLock}
          selectedRelationshipId={selectedRelationship?.id}
          selectedTableId={selectedTable?.id}
          onSelectedTableIdsChange={setSelectedCanvasTableIds}
          tableSelectionRevision={tableSelectionRevision}
          onStageCreateRelationship={stageCreateRelationship}
          onStageCreateTable={stageCreateTable}
          onStageCreateTextNote={stageCreateTextNote}
          onStageDeleteRelationship={stageDeleteRelationship}
          onStageDeleteTables={stageDeleteTables}
          onStageDeleteTextNote={stageDeleteTextNote}
          onStageDuplicateTable={stageDuplicateTable}
          onStageRelationshipRouteChange={stageRelationshipRouteChange}
          onStageTableLayoutChanges={stageTableLayoutChanges}
          onStageTextNoteContentChange={stageTextNoteContentChange}
          onStageTextNoteLayoutChange={stageTextNoteLayoutChange}
          tableManagementData={selectedTableManagementData}
          tableManagementInitialColumnId={selection.columnId}
          tableManagementInitialTab={tableManagementInitialTab}
          tableManagementReturnToBasePath={tableManagementReturnToBasePath}
          onCloseTableManagement={closeProjectTableManagementModal}
          onCreateFolderClick={() => setIsCreateFolderPanelOpen(true)}
          onSelectCanvas={selectedFolder ? () => updateSelection({ folderId: selectedFolder.id }, "none") : undefined}
          onSelectRelationship={
            selectedFolder
              ? (relationshipId) => updateSelection(selectProjectRelationship({ folderId: selectedFolder.id }, relationshipId), "push")
              : undefined
          }
          onRetryCanvasLoad={folderLoadError ? retrySelectedFolderLoad : undefined}
          onReloadDiagram={reloadSelectedFolderDiagram}
          onReleaseFolderEditLock={releaseCurrentFolderEditLock}
          onTableColumnsChange={updateProjectTableColumns}
          onTableConstraintsChange={updateProjectTableConstraints}
          onTableDetailsChange={updateProjectTableDetails}
          onSelectTable={
            selectedFolder
              ? (tableId, details) => {
                  if (isTempTableId(tableId)) {
                    showToast("상단 저장 버튼을 눌러 테이블을 먼저 저장한 뒤 상세 정보를 편집할 수 있습니다.", { variant: "info" });
                    return;
                  }

                  const historyMode = details?.tab || details?.columnId || details?.relationshipId ? "push" : "none";

                  logProjectTableDetailDebug("workspace.canvasSelectTable", {
                    details: details ?? {},
                    folderId: selectedFolder.id,
                    tableId,
                  });
                  updateSelection({
                    columnId: details?.columnId,
                    folderId: selectedFolder.id,
                    isTableDetailsOpen: true,
                    relationshipId: details?.relationshipId,
                    tab: details?.tab,
                    tableId,
                  }, historyMode);
                }
              : undefined
          }
          arrangeDiagramAction={withCurrentEditLockTokenFormAction(arrangeDiagramAction)}
          createTableAction={withCurrentEditLockTokenFormAction(createTableAction)}
          createTextNoteAction={withCurrentEditLockTokenMutationAction(createTextNoteAction)}
          duplicateTableAction={withCurrentEditLockTokenDuplicateAction(duplicateTableAction)}
          deleteTableAction={withCurrentEditLockTokenMutationAction(deleteTableAction)}
          deleteTextNoteAction={withCurrentEditLockTokenMutationAction(deleteTextNoteAction)}
          updateTablePositionAction={withCurrentEditLockTokenFormAction(updateTablePositionAction)}
          updateTablePositionsAction={withCurrentEditLockTokenFormAction(updateTablePositionsAction)}
          updateTextNoteAction={withCurrentEditLockTokenMutationAction(updateTextNoteAction)}
          createColumnsAction={withCurrentEditLockToken(createColumnsAction)}
          createRelationshipAction={withCurrentEditLockToken(createRelationshipAction)}
          deleteConstraintAction={withCurrentEditLockToken(deleteConstraintAction)}
          deleteRelationshipAction={withCurrentEditLockToken(deleteRelationshipAction)}
          saveColumnGridAction={withCurrentEditLockToken(saveColumnGridAction)}
          saveConstraintAction={withCurrentEditLockToken(saveConstraintAction)}
          updateRelationshipRouteAction={withCurrentEditLockTokenFormAction(updateRelationshipRouteAction)}
          updateTableAction={withCurrentEditLockToken(updateTableAction)}
        />
      </ProjectEditorWorkspace>
      {effectiveCanEdit ? (
        <div
          aria-hidden={!isCreateFolderPanelOpen}
          aria-label="모바일 새 업무 바텀 시트"
          className={`fixed inset-0 z-50 lg:hidden ${isCreateFolderPanelOpen ? "pointer-events-auto" : "pointer-events-none"}`}
        >
          <button
            aria-label="새 업무 폴더 패널 닫기"
            className={`absolute inset-0 bg-black/25 transition-opacity ${isCreateFolderPanelOpen ? "opacity-100" : "opacity-0"}`}
            type="button"
            onClick={() => setIsCreateFolderPanelOpen(false)}
          />
          <div
            className={`absolute inset-x-0 bottom-0 rounded-t-lg border border-border-subtle bg-surface p-3 shadow-lg transition-transform ${isCreateFolderPanelOpen ? "translate-y-0" : "translate-y-full"}`}
          >
            <CreateFolderPanel
              action={handleCreateFolderAction}
              className="grid gap-0"
              isFirstFolder={projectFolders.length === 0}
              projectId={projectId}
              onClose={() => setIsCreateFolderPanelOpen(false)}
            />
          </div>
        </div>
      ) : null}
      <UnsavedCanvasChangesDialog
        isOpen={pendingNavigationAction !== null}
        isSaving={isSavingCanvasChanges}
        onCancel={() => setPendingNavigationAction(null)}
        onDiscardAndMove={() => {
          const nextAction = pendingNavigationAction;
          setPendingNavigationAction(null);
          setPendingCanvasChanges(null);
          setCanvasResetRevision((current) => current + 1);
          nextAction?.();
        }}
        onSaveAndMove={() => {
          const nextAction = pendingNavigationAction;
          void savePendingCanvasChanges().then((saved) => {
            if (!saved) {
              return;
            }

            setPendingNavigationAction(null);
            nextAction?.();
          });
        }}
      />
      {enableDdlExport ? (
        <DdlExportDialog
          dbms={projectDbmsType}
          errorMessage={ddlExportError}
          initialAppliedTableIds={initialDdlAppliedTableIds}
          isLoading={false}
          open={isDdlExportDialogOpen}
          tables={ddlExportTables}
          onClose={() => setIsDdlExportDialogOpen(false)}
          onRetry={selectedFolder ? () => void fetchDdlExportTables(selectedFolder.id) : undefined}
        />
      ) : null}
    </>
  );
}

function getFolderEditLockIndicators(participants: ProjectPresenceParticipant[]) {
  const indicators = new Map<string, ProjectFolderTreeItem["editLockIndicator"]>();
  const now = Date.now();

  function addParticipant(participant: ProjectPresenceParticipant) {
    if (!participant?.folderId || !participant.editingTargetType || !participant.editLockExpiresAt) {
      return;
    }

    if (new Date(participant.editLockExpiresAt).getTime() < now) {
      return;
    }

    indicators.set(participant.folderId, {
      isCurrentViewer: Boolean(participant.isCurrentViewer),
      label: participant.isCurrentViewer ? "내가 편집중" : "편집중",
    });
  }

  participants.forEach(addParticipant);

  return indicators;
}

function getEditingPresence({
  canEdit,
  selectedColumnId,
  selectedRelationshipId,
  selectedTable,
  selectedTab,
}: {
  canEdit: boolean;
  selectedColumnId?: string;
  selectedRelationshipId?: string;
  selectedTable: TableManagementData | null;
  selectedTab: TableManagementTabKey;
}): {
  id: string | null;
  label: string | null;
  type: PresenceEditingTargetType;
} {
  if (!canEdit || !selectedTable) {
    return { id: null, label: null, type: null };
  }

  if (selectedTab === "columns" && selectedColumnId) {
    const selectedColumn = selectedTable.columns.find((column) => column.id === selectedColumnId);

    return {
      id: selectedColumnId,
      label: selectedColumn ? `${selectedTable.name}.${selectedColumn.name}` : `${selectedTable.name} 컬럼`,
      type: "COLUMN",
    };
  }

  if (selectedTab === "relationships" && selectedRelationshipId) {
    return {
      id: selectedRelationshipId,
      label: `${selectedTable.name} 관계`,
      type: "RELATIONSHIP",
    };
  }

  return {
    id: selectedTable.id,
    label: selectedTable.name,
    type: "TABLE",
  };
}

function ProjectMobileWorkspaceActions({
  folders,
  isOpen,
  onClose,
  onSelectFolder,
  onSelectTable,
  selectedFolderId,
  selectedTableId,
}: {
  folders: ProjectFolderTreeItem[];
  isOpen: boolean;
  onClose: () => void;
  onSelectFolder: (folderId: string) => void;
  onSelectTable: (folderId: string, tableId: string) => void;
  selectedFolderId?: string;
  selectedTableId?: string;
}) {
  return (
    <div
      aria-hidden={!isOpen}
      aria-label="모바일 업무 선택 레이어"
      className={`fixed inset-0 z-50 lg:hidden ${isOpen ? "pointer-events-auto" : "pointer-events-none"}`}
    >
      <button
        aria-label="모바일 업무 선택 닫기"
        className={`absolute inset-0 bg-black/25 transition-opacity ${isOpen ? "opacity-100" : "opacity-0"}`}
        type="button"
        onClick={onClose}
      />
      <aside
        className={`absolute left-0 top-0 flex h-full w-[min(22rem,calc(100vw-3rem))] flex-col border-r border-border-subtle bg-surface shadow-xl transition-transform ${isOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-start justify-between gap-2 border-b border-border-subtle px-4 py-3">
          <div>
            <p className="text-sm font-semibold">업무와 테이블 선택</p>
            <p className="mt-0.5 text-xs text-text-muted">업무 폴더와 테이블로 이동합니다.</p>
          </div>
          <button
            aria-label="모바일 업무 선택 닫기"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text-primary"
            type="button"
            onClick={onClose}
          >
            <X size={16} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {folders.length > 0 ? (
            <div className="grid gap-1">
              {folders.map((folder) => {
                const isSelectedFolder = folder.id === selectedFolderId;

                return (
                  <div
                    className={`rounded-md ${isSelectedFolder ? "bg-accent-muted" : ""}`}
                    key={folder.id}
                  >
                    <button
                      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 py-2 text-left transition hover:bg-surface-muted"
                      type="button"
                      onClick={() => onSelectFolder(folder.id)}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-text-primary">
                          {folder.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-text-muted">
                          테이블 {folder.tableCount}개
                        </span>
                      </span>
                      <FolderOpen size={14} aria-hidden className="text-text-secondary" />
                    </button>
                    {isSelectedFolder ? (
                      <div className="border-t border-border-subtle px-2 py-2">
                        <p className="mb-1 text-[11px] font-semibold text-text-muted">테이블</p>
                        {folder.tables.length > 0 ? (
                          <div className="grid gap-1">
                            {folder.tables.map((table) => (
                              <button
                                className={`grid w-full gap-0.5 rounded-md px-2 py-1.5 text-left transition hover:bg-surface ${
                                  selectedTableId === table.id ? "bg-surface" : ""
                                }`}
                                key={table.id}
                                type="button"
                                onClick={() => onSelectTable(folder.id, table.id)}
                              >
                                <span className="truncate text-xs font-semibold text-text-primary">
                                  {table.displayName || table.name}
                                </span>
                                <span className="text-[11px] text-text-muted">컬럼 {table.columnCount}개</span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <p className="rounded-md border border-dashed border-border px-2 py-3 text-xs text-text-muted">
                            아직 테이블이 없습니다.
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-md border border-dashed border-border px-3 py-4 text-xs text-text-muted">
              조회 가능한 업무 폴더가 없습니다.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

function ProjectMobileWorkspaceDock({
  canCreateFolder,
  folders,
  isWorkspaceLayerOpen,
  onCreateFolder,
  onCloseWorkspaceLayer,
  onOpenWorkspaceLayer,
  onSelectFolder,
  onSelectTable,
  selectedFolderId,
  selectedTableId,
}: {
  canCreateFolder: boolean;
  folders: ProjectFolderTreeItem[];
  isWorkspaceLayerOpen: boolean;
  onCreateFolder: () => void;
  onCloseWorkspaceLayer: () => void;
  onOpenWorkspaceLayer: () => void;
  onSelectFolder: (folderId: string) => void;
  onSelectTable: (folderId: string, tableId: string) => void;
  selectedFolderId?: string;
  selectedTableId?: string;
}) {
  return (
    <>
      <ProjectMobileWorkspaceActions
        folders={folders}
        isOpen={isWorkspaceLayerOpen}
        selectedFolderId={selectedFolderId}
        selectedTableId={selectedTableId}
        onClose={onCloseWorkspaceLayer}
        onSelectFolder={onSelectFolder}
        onSelectTable={onSelectTable}
      />
      <nav
        aria-label="모바일 작업 독"
        className="fixed inset-x-2 bottom-[max(0.25rem,env(safe-area-inset-bottom))] z-40 grid grid-cols-4 rounded-lg border border-border-subtle bg-surface/95 pb-[max(0.25rem,env(safe-area-inset-bottom))] text-xs font-semibold text-text-secondary shadow-lg backdrop-blur lg:hidden"
      >
        <Link
          aria-label="대시보드로"
          className="inline-flex h-12 flex-col items-center justify-center gap-0.5 hover:bg-surface-muted hover:text-text-primary"
          href="/"
        >
          <House size={16} aria-hidden />
          홈
        </Link>
        <button
          aria-label="업무 선택 열기"
          className="inline-flex h-12 flex-col items-center justify-center gap-0.5 hover:bg-surface-muted hover:text-text-primary"
          type="button"
          onClick={onOpenWorkspaceLayer}
        >
          <FolderTree size={16} aria-hidden />
          업무
        </button>
        <button
          aria-label="새 업무 폴더"
          className="inline-flex h-12 flex-col items-center justify-center gap-0.5 hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-45"
          disabled={!canCreateFolder}
          type="button"
          onClick={onCreateFolder}
        >
          <FolderPlus size={16} aria-hidden />
          새 업무
        </button>
        <details className="relative">
          <summary
            aria-label="모바일 추가 작업"
            className="flex h-12 cursor-pointer list-none flex-col items-center justify-center gap-0.5 hover:bg-surface-muted hover:text-text-primary"
            role="button"
          >
            <MoreHorizontal size={16} aria-hidden />
            더보기
          </summary>
          <div className="absolute bottom-full right-0 mb-2 w-48 overflow-hidden rounded-md border border-border-subtle bg-surface text-sm shadow-lg">
            <p className="px-3 py-2 text-xs text-text-muted">추가 작업이 없습니다.</p>
          </div>
        </details>
      </nav>
    </>
  );
}

function useElementById(elementId: string) {
  const [mobileActionsRoot, setMobileActionsRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setMobileActionsRoot(document.getElementById(elementId));
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [elementId]);

  return mobileActionsRoot;
}

function CreateFolderPanel({
  action,
  className,
  isFirstFolder,
  onClose,
  projectId,
}: {
  action: CreateFolderAction;
  className: string;
  isFirstFolder: boolean;
  onClose: () => void;
  projectId: string;
}) {
  const createFolderTitle = isFirstFolder ? "첫 업무 폴더 만들기" : "새 업무 폴더";
  const createFolderSubmitLabel = isFirstFolder ? "업무 폴더 만들기" : "추가";

  return (
    <form
      action={async (formData) => {
        await action(formData);
      }}
      className={className}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{createFolderTitle}</p>
          <p className="mt-0.5 text-xs text-text-muted">업무 단위로 ERD를 나눠 관리합니다.</p>
        </div>
        <button
          aria-label="새 업무 폴더 패널 닫기"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface hover:text-text-primary"
          type="button"
          onClick={onClose}
        >
          <X size={15} aria-hidden />
        </button>
      </div>
      <input name="projectId" type="hidden" value={projectId} />
      <label className="block">
        <span className="text-xs font-semibold text-text-secondary">업무 폴더명</span>
        <input
          className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
          name="name"
          placeholder={isFirstFolder ? "첫 업무 폴더 만들기" : "업무 폴더명"}
          required
        />
      </label>
      <label className="mt-2 block">
        <span className="text-xs font-semibold text-text-secondary">설명</span>
        <textarea
          className="mt-1 min-h-20 w-full resize-y rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          name="description"
          placeholder="업무 폴더 설명"
        />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          className="inline-flex h-9 items-center justify-center rounded-md border border-border-subtle bg-surface px-3 text-sm font-medium text-text-secondary hover:bg-surface-muted"
          type="button"
          onClick={onClose}
        >
          취소
        </button>
        <button
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700"
          type="submit"
        >
          <FolderPlus size={15} aria-hidden />
          {createFolderSubmitLabel}
        </button>
      </div>
    </form>
  );
}

function SearchResults({
  groups,
  isLoading,
  onOpenTableDetails,
  onSelectFolder,
  onSelectTable,
  searchKeyword,
  searchResultCount,
}: {
  groups: Array<{ folderName: string; folderId: string; matches: Array<SearchMatch> }>;
  isLoading: boolean;
  onOpenTableDetails: (folderId: string, tableId: string) => void;
  onSelectFolder: (folderId: string) => void;
  onSelectTable: (folderId: string, tableId: string) => void;
  searchKeyword: string;
  searchResultCount: number;
}) {
  return (
    <>
      <div className="mt-3 rounded-md border border-accent border-dashed px-3 py-2 text-xs text-text-muted">
        {isLoading ? "검색 중입니다." : `검색어 "${searchKeyword}"에 대한 결과: ${searchResultCount}건`}
      </div>
      {!isLoading && groups.length > 0 ? (
        <div className="divide-y divide-border-subtle">
          {groups.map((group) => (
            <div key={group.folderId}>
              <button
                className="grid w-full gap-1 border-b border-border-subtle bg-surface px-3 py-3 text-left hover:bg-surface-muted"
                type="button"
                onClick={() => onSelectFolder(group.folderId)}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FolderOpen size={16} className="shrink-0 text-text-secondary" aria-hidden />
                  <span className="truncate text-sm font-semibold">{group.folderName}</span>
                </span>
                <span className="text-xs text-text-muted">업무 내 매칭 결과 {group.matches.length}건</span>
              </button>
              <div className="px-3 py-2">
                {group.matches.map((match) => (
                  <button
                    className="mb-2 block w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-2 text-left last:mb-0 hover:bg-surface"
                    type="button"
                    onClick={() => onSelectTable(match.folderId, match.tableId)}
                    onDoubleClick={() => onOpenTableDetails(match.folderId, match.tableId)}
                    key={`${match.tableId}-${match.kind}-${match.columnId ?? "table"}`}
                  >
                    <span className="text-xs font-semibold text-text-secondary">{match.folderName}</span>
                    <span className="mt-1 block truncate text-sm font-semibold">
                      {match.kind === "column" ? `${match.tableName} · ${match.columnName}` : match.tableName}
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1 text-xs text-text-muted">
                      <Table2 size={12} aria-hidden />
                      {match.kind === "column" ? "컬럼" : "테이블"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : !isLoading ? (
        <div className="p-4">
          <div className="rounded-md border border-dashed border-border px-4 py-8">
            <p className="text-sm font-semibold">검색 결과가 없습니다.</p>
            <p className="mt-1 text-sm text-text-secondary">프로젝트 내 테이블 또는 컬럼으로 검색해 보세요.</p>
          </div>
        </div>
      ) : null}
    </>
  );
}

function buildProjectSelectionUrl(
  basePath: string,
  selection: ProjectSelectionState,
) {
  const params = new URLSearchParams();

  if (selection.folderId) {
    params.set("folderId", selection.folderId);
  }

  if (selection.tableId) {
    if (selection.isTableDetailsOpen) {
      params.set("tableId", selection.tableId);
    }
  }

  if (selection.tab) {
    params.set("tab", selection.tab);
  }

  if (selection.columnId) {
    params.set("columnId", selection.columnId);
  }

  if (selection.relationshipId) {
    params.set("relationshipId", selection.relationshipId);
  }

  return `${basePath}${params.toString() ? `?${params.toString()}` : ""}`;
}

function normalizeLoadedFolder(folder: LoadedProjectFolder, etag?: string | null): ProjectFolder {
  const updatedAt = getSafeDateValue(folder.updatedAt, new Date());

  return {
    ...folder,
    diagrams: folder.diagrams.map((diagram) => normalizeLoadedDiagram(diagram)),
    erdVersion: folder.erdVersion ?? normalizeErdVersionFromEtag(etag),
    latestUpdatedAt: getSafeDateValue(folder.latestUpdatedAt, updatedAt),
    updatedAt,
    isErdLoaded: true,
  };
}

function normalizeLoadedDiagram(diagram: LoadedProjectDiagram): ProjectDiagram {
  const tables = diagram.tables.map((table) => ({
    ...table,
    clickhouseOrderByKeys: table.clickhouseOrderByKeys ?? [],
    constraints: table.constraints ?? [],
    description: table.description ?? null,
    isDetailLoaded: table.isDetailLoaded === true,
    columns: table.columns.map((column) => ({
      ...column,
      defaultValue: column.defaultValue ?? null,
      description: column.description ?? null,
      isIndexed: column.isIndexed ?? false,
      isUnique: column.isUnique ?? false,
    })),
  }));
  const tablesById = new Map(tables.map((table) => [table.id, table]));
  const columnsById = new Map(tables.flatMap((table) => table.columns.map((column) => [column.id, column] as const)));

  return {
    ...diagram,
    tables,
    relationships: diagram.relationships.map((relationship) => {
      const foreignKeyTable = relationship.foreignKeyTable ?? tablesById.get(relationship.foreignKeyTableId);
      const referencedTable = relationship.referencedTable ?? tablesById.get(relationship.referencedTableId);
      const foreignKeyColumn = relationship.foreignKeyColumn ?? columnsById.get(relationship.foreignKeyColumnId);
      const referencedColumn = relationship.referencedColumn ?? columnsById.get(relationship.referencedColumnId);

      return {
        ...relationship,
        foreignKeyTable: {
          id: relationship.foreignKeyTableId,
          name: foreignKeyTable?.name ?? "",
          displayName: foreignKeyTable?.displayName ?? null,
        },
        foreignKeyColumn: {
          id: relationship.foreignKeyColumnId,
          name: foreignKeyColumn?.name ?? "",
        },
        referencedTable: {
          id: relationship.referencedTableId,
          name: referencedTable?.name ?? "",
          displayName: referencedTable?.displayName ?? null,
        },
        referencedColumn: {
          id: relationship.referencedColumnId,
          name: referencedColumn?.name ?? "",
        },
      };
    }),
  };
}

function replaceProjectTable(folders: ProjectFolder[], nextTable: ProjectTable) {
  return folders.map((folder) => ({
    ...folder,
    diagrams: folder.diagrams.map((diagram) => ({
      ...diagram,
      tables: diagram.tables.map((table) => (table.id === nextTable.id ? {
        ...table,
        ...nextTable,
        _count: {
          ...table._count,
          ...nextTable._count,
        },
      } : table)),
    })),
  }));
}

function replaceProjectFolderPreservingTableDetails(folders: ProjectFolder[], loadedFolder: ProjectFolder) {
  const currentFolder = folders.find((folder) => folder.id === loadedFolder.id);

  if (!currentFolder) {
    return folders.map((folder) => (folder.id === loadedFolder.id ? loadedFolder : folder));
  }

  const currentTablesById = new Map(
    currentFolder.diagrams.flatMap((diagram) => diagram.tables).map((table) => [table.id, table]),
  );
  const mergedFolder = {
    ...loadedFolder,
    diagrams: loadedFolder.diagrams.map((diagram) => ({
      ...diagram,
      tables: diagram.tables.map((table) => {
        const currentTable = currentTablesById.get(table.id);

        if (!currentTable?.isDetailLoaded) {
          return table;
        }

        return {
          ...table,
          clickhouseOrderByKeys: currentTable.clickhouseOrderByKeys,
          columns: table.columns.map((column) => {
            const currentColumn = currentTable.columns.find((candidate) => candidate.id === column.id);

            return {
              ...column,
              defaultValue: currentColumn?.defaultValue ?? column.defaultValue,
              description: currentColumn?.description ?? column.description,
              isIndexed: currentColumn?.isIndexed ?? column.isIndexed,
              isUnique: currentColumn?.isUnique ?? column.isUnique,
            };
          }),
          constraints: currentTable.constraints,
          description: currentTable.description,
          isDetailLoaded: true,
          secondaryName: currentTable.secondaryName,
        };
      }),
    })),
  };

  return folders.map((folder) => (folder.id === loadedFolder.id ? mergedFolder : folder));
}

function normalizeErdVersionFromEtag(etag?: string | null) {
  return etag?.replace(/^"|"$/g, "");
}

function toTableManagementData({
  constraintNamingRules,
  dbmsType,
  diagram,
  diagramId,
  folderId,
  folderName,
  projectId,
  table,
}: {
  constraintNamingRules: ProjectConstraintNamingRule[];
  dbmsType: DdlDbmsType;
  diagram: ProjectDiagram;
  diagramId: string;
  folderId: string;
  folderName: string;
  projectId: string;
  table: ProjectTable;
}): TableManagementData {
  const relationshipCount = table._count.foreignKeys + table._count.references;
  const connectedRelationships = diagram.relationships.filter(
    (relationship) => relationship.foreignKeyTableId === table.id || relationship.referencedTableId === table.id,
  );
  const tableClickHouseOrderByKeys = table.clickhouseOrderByKeys ?? [];
  const tableConstraints = table.constraints ?? [];
  const constraintColumnFlags = getProjectConstraintColumnFlags(tableConstraints);

  return {
    auxiliaryName: table.secondaryName ?? folderName,
    clickhouseOrderByKeys: tableClickHouseOrderByKeys.map((key) => ({
      columnId: key.columnId,
      name: key.column.name,
      sortOrder: key.sortOrder,
    })),
    columns: table.columns.map((column, index) => ({
      defaultValue: column.defaultValue ?? "",
      description: column.description ?? "",
      dbmsAttributes: (column.dbmsAttributes ?? []).map((attribute) => ({
        kind: attribute.kind,
        expression: attribute.expression,
        sortOrder: attribute.sortOrder,
      })),
      displayName: column.displayName ?? "",
      id: column.id,
      isPrimaryKey: column.isPrimaryKey,
      key: getTableManagementColumnKey(column, constraintColumnFlags),
      length: formatTableManagementColumnLength(column),
      name: column.name,
      notNull: column.notNull ? "NOT NULL" : "NULL",
      notNullValue: column.notNull,
      scale: column.scale?.toString() ?? "",
      sortOrder: index + 1,
      type: column.type,
    })),
    constraintNamingRules: constraintNamingRules.map((rule) => ({
      format: rule.format,
      prefix: rule.prefix,
      separator: rule.separator,
      type: rule.type,
    })),
    constraints: tableConstraints.map((constraint) => ({
      columns: constraint.columns.map((constraintColumn) => ({
        displayName: "",
        id: constraintColumn.columnId,
        name: constraintColumn.column.name,
        sortOrder: constraintColumn.sortOrder,
      })),
      id: constraint.id,
      name: constraint.name,
      nameSource: constraint.nameSource,
      type: constraint.type,
    })),
    description: table.description ?? "",
    dbmsType,
    diagramId,
    displayName: table.displayName ?? table.name,
    folderId,
    id: table.id,
    name: table.name,
    projectId,
    relationshipTables: diagram.tables.map((diagramTable) => ({
      columns: diagramTable.columns.map((column) => ({
        id: column.id,
        name: column.name,
      })),
      displayName: diagramTable.displayName ?? diagramTable.name,
      id: diagramTable.id,
      name: diagramTable.name,
    })),
    relationships: connectedRelationships.map((relationship) => ({
      foreignKeyColumn: relationship.foreignKeyColumn,
      foreignKeyColumnId: relationship.foreignKeyColumnId,
      foreignKeyTable: {
        ...relationship.foreignKeyTable,
        displayName: relationship.foreignKeyTable.displayName ?? relationship.foreignKeyTable.name,
      },
      foreignKeyTableId: relationship.foreignKeyTableId,
      id: relationship.id,
      manyToManyGroupId: relationship.manyToManyGroupId,
      referencedColumn: relationship.referencedColumn,
      referencedColumnId: relationship.referencedColumnId,
      referencedTable: {
        ...relationship.referencedTable,
        displayName: relationship.referencedTable.displayName ?? relationship.referencedTable.name,
      },
      referencedTableId: relationship.referencedTableId,
      relationshipType: relationship.relationshipType,
      routeBendOffsetX: relationship.routeBendOffsetX,
      routeBendOffsetY: relationship.routeBendOffsetY,
      routeSourceOffsetY: relationship.routeSourceOffsetY,
      routeTargetOffsetX: relationship.routeTargetOffsetX,
      routeTargetOffsetY: relationship.routeTargetOffsetY,
      routeTargetCornerOffsetY: relationship.routeTargetCornerOffsetY,
      routeWaypoints: relationship.routeWaypoints ?? null,
    })),
    relationshipSummary:
      relationshipCount > 0
        ? `연결된 관계 ${relationshipCount}개 · 참조 ${table._count.foreignKeys}개 · 참조받음 ${table._count.references}개`
        : "연결된 관계가 없습니다.",
  };
}

function getTableManagementColumnKey(
  column: ProjectColumn,
  constraintColumnFlags: Map<string, Pick<ProjectColumn, "isPrimaryKey" | "isUnique" | "isIndexed">>,
) {
  const flags = constraintColumnFlags.get(column.id) ?? {
    isPrimaryKey: column.isPrimaryKey,
    isUnique: column.isUnique ?? false,
    isIndexed: column.isIndexed ?? false,
  };

  if (flags.isPrimaryKey) {
    return "PK";
  }

  if (flags.isUnique) {
    return "UQ";
  }

  if (flags.isIndexed) {
    return "IDX";
  }

  return "-";
}

function getProjectConstraintColumnFlags(constraints: ProjectConstraint[]) {
  const columnFlags = new Map<string, Pick<ProjectColumn, "isPrimaryKey" | "isUnique" | "isIndexed">>();

  for (const constraint of constraints) {
    for (const column of constraint.columns) {
      const currentFlags = columnFlags.get(column.columnId) ?? {
        isPrimaryKey: false,
        isUnique: false,
        isIndexed: false,
      };

      columnFlags.set(column.columnId, {
        isPrimaryKey: currentFlags.isPrimaryKey || constraint.type === "PRIMARY_KEY",
        isUnique: currentFlags.isUnique || constraint.type === "UNIQUE",
        isIndexed: currentFlags.isIndexed || constraint.type === "INDEX",
      });
    }
  }

  return columnFlags;
}

function toProjectColumnFromTableManagementColumn(column: TableManagementColumnData, table: ProjectTable): ProjectColumn {
  const currentColumn = table.columns.find((candidate) => candidate.id === column.id);
  const metrics = resolveProjectColumnMetrics(column.type, column.length, column.scale);

  return {
    defaultValue: column.defaultValue || null,
    description: column.description || null,
    displayName: column.displayName || null,
    dbmsAttributes: column.dbmsAttributes,
    id: column.id,
    isIndexed: currentColumn?.isIndexed ?? false,
    isPrimaryKey: column.isPrimaryKey,
    isUnique: currentColumn?.isUnique ?? false,
    length: metrics.length,
    name: column.name,
    notNull: column.notNullValue,
    precision: metrics.precision,
    scale: metrics.scale,
    type: column.type,
  };
}

function updateRelationshipColumnNames(relationship: ProjectRelationship, columns: TableManagementColumnData[]) {
  const foreignKeyColumn = columns.find((column) => column.id === relationship.foreignKeyColumnId);
  const referencedColumn = columns.find((column) => column.id === relationship.referencedColumnId);

  if (!foreignKeyColumn && !referencedColumn) {
    return relationship;
  }

  return {
    ...relationship,
    foreignKeyColumn: foreignKeyColumn
      ? {
          ...relationship.foreignKeyColumn,
          name: foreignKeyColumn.name,
        }
      : relationship.foreignKeyColumn,
    referencedColumn: referencedColumn
      ? {
          ...relationship.referencedColumn,
          name: referencedColumn.name,
        }
      : relationship.referencedColumn,
  };
}

function updateConstraintColumnNames(constraint: ProjectConstraint, columns: TableManagementColumnData[]) {
  return {
    ...constraint,
    columns: constraint.columns.map((constraintColumn) => {
      const nextColumn = columns.find((column) => column.id === constraintColumn.columnId);

      if (!nextColumn) {
        return constraintColumn;
      }

      return {
        ...constraintColumn,
        column: {
          ...constraintColumn.column,
          name: nextColumn.name,
        },
      };
    }),
  };
}

function getConstraintColumnFlags(constraints: TableManagementConstraintData[]) {
  const columnFlags = new Map<string, Pick<ProjectColumn, "isPrimaryKey" | "isUnique" | "isIndexed">>();

  for (const constraint of constraints) {
    for (const column of constraint.columns) {
      const currentFlags = columnFlags.get(column.id) ?? {
        isPrimaryKey: false,
        isUnique: false,
        isIndexed: false,
      };

      columnFlags.set(column.id, {
        isPrimaryKey: currentFlags.isPrimaryKey || constraint.type === "PRIMARY_KEY",
        isUnique: currentFlags.isUnique || constraint.type === "UNIQUE",
        isIndexed: currentFlags.isIndexed || constraint.type === "INDEX",
      });
    }
  }

  return columnFlags;
}

function updateProjectColumnKeyFlags(
  column: ProjectColumn,
  constraintColumnFlags: Map<string, Pick<ProjectColumn, "isPrimaryKey" | "isUnique" | "isIndexed">>,
): ProjectColumn {
  const flags = constraintColumnFlags.get(column.id) ?? {
    isPrimaryKey: false,
    isUnique: false,
    isIndexed: false,
  };

  return {
    ...column,
    ...flags,
  };
}

function toProjectConstraintFromTableManagementConstraint(constraint: TableManagementConstraintData): ProjectConstraint {
  return {
    id: constraint.id,
    name: constraint.name,
    nameSource: constraint.nameSource,
    type: constraint.type,
    columns: constraint.columns.map((column) => ({
      columnId: column.id,
      sortOrder: column.sortOrder,
      column: {
        id: column.id,
        name: column.name,
      },
    })),
  };
}

function resolveProjectColumnMetrics(type: string, length: string, scale: string) {
  const normalizedType = type.trim().toLocaleLowerCase("en-US");
  const parsedLength = parseColumnMetric(length);
  const parsedScale = parseColumnMetric(scale);

  if (normalizedType === "decimal" || normalizedType === "numeric") {
    return {
      length: null,
      precision: parsedLength,
      scale: parsedScale,
    };
  }

  return {
    length: parsedLength,
    precision: null,
    scale: null,
  };
}

function parseColumnMetric(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  const parsedValue = Number(trimmedValue);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

function formatTableManagementColumnLength(column: ProjectColumn) {
  if (column.length !== null) {
    return column.length.toString();
  }

  if (column.precision !== null) {
    return column.precision.toString();
  }

  return "";
}
