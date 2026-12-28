import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const canvasSource = readFileSync(new URL("./diagram-canvas.tsx", import.meta.url), "utf8");
const controllerSource = readFileSync(new URL("./canvas-zoom-controller.tsx", import.meta.url), "utf8");
const projectEditorWorkspaceSource = readFileSync(new URL("./project-editor-workspace.tsx", import.meta.url), "utf8");
const projectWorkspaceSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");
const projectHeaderSource = readFileSync(new URL("./project-header.tsx", import.meta.url), "utf8");
const projectSwitcherSource = readFileSync(new URL("./project-switcher.tsx", import.meta.url), "utf8");
const projectSaveStatusSource = readFileSync(new URL("./project-save-status.tsx", import.meta.url), "utf8");
const tableManagementSource = readFileSync(new URL("../table-management/table-management-panel.tsx", import.meta.url), "utf8");
const platformSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");
const platformSchemaSource = readFileSync(new URL("../../server/actions/platform/schemas.ts", import.meta.url), "utf8");
const queriesSource = readFileSync(new URL("../../server/projects/queries.ts", import.meta.url), "utf8");
const projectPageSource = readFileSync(new URL("../../app/projects/[projectId]/page.tsx", import.meta.url), "utf8");
const prismaSchemaSource = readFileSync(new URL("../../../prisma/schema.prisma", import.meta.url), "utf8");
const canvasTypesSource = readFileSync(new URL("./canvas/diagram-canvas-types.ts", import.meta.url), "utf8");
const canvasGeometrySource = readFileSync(new URL("./canvas/diagram-canvas-geometry.ts", import.meta.url), "utf8");
const canvasFormatSource = readFileSync(new URL("./canvas/diagram-canvas-format.ts", import.meta.url), "utf8");
const canvasModuleSource = `${canvasSource}\n${canvasTypesSource}\n${canvasGeometrySource}\n${canvasFormatSource}`;
const miniMapSource = canvasSource.slice(canvasSource.indexOf("export function DiagramMiniMap"));

test("canvas implementation is split into focused canvas modules", () => {
  assert.equal(existsSync(new URL("./canvas/diagram-canvas-types.ts", import.meta.url)), true);
  assert.equal(existsSync(new URL("./canvas/diagram-canvas-geometry.ts", import.meta.url)), true);
  assert.equal(existsSync(new URL("./canvas/diagram-canvas-format.ts", import.meta.url)), true);
  assert.equal(canvasSource.includes("@/features/projects/canvas/diagram-canvas-types"), true);
  assert.equal(canvasSource.includes("@/features/projects/canvas/diagram-canvas-geometry"), true);
  assert.equal(canvasSource.includes("@/features/projects/canvas/diagram-canvas-format"), true);
  assert.equal(canvasSource.includes("function getRenderedTableHeight"), false);
  assert.equal(canvasSource.includes("function getDiagramTableNameParts"), false);
});

function getFunctionBody(source, functionName) {
  const declaration = `function ${functionName}() {`;
  const start = source.indexOf(declaration);

  assert.notEqual(start, -1, `${functionName} declaration should exist`);

  let depth = 0;
  let bodyStart = -1;

  for (let index = start; index < source.length; index += 1) {
    const character = source[index];

    if (character === "{") {
      depth += 1;

      if (bodyStart === -1) {
        bodyStart = index + 1;
      }
    }

    if (character === "}") {
      depth -= 1;

      if (bodyStart !== -1 && depth === 0) {
        return source.slice(bodyStart, index);
      }
    }
  }

  assert.fail(`${functionName} body should close`);
}

test("DiagramCanvas does not render duplicate floating or zoom toolbars", () => {
  assert.equal(canvasSource.includes('aria-label="캔버스 도구"'), false);
  assert.equal(canvasSource.includes("<ZoomControls"), false);
  assert.equal(canvasSource.includes("function ZoomControls"), false);
});

test("CanvasZoomController left toolbar owns canvas operation controls", () => {
  assert.equal(controllerSource.includes('aria-label="캔버스 도구"'), true);
  assert.equal(controllerSource.includes('label="선택/편집"'), true);
  assert.equal(controllerSource.includes('label="캔버스 이동"'), true);
  assert.equal(controllerSource.includes('label="선택"'), false);
  assert.equal(controllerSource.includes('label="이동"'), false);
  assert.equal(controllerSource.includes("Undo2"), true);
  assert.equal(controllerSource.includes("Redo2"), true);
  assert.equal(controllerSource.includes('label="되돌리기"'), true);
  assert.equal(controllerSource.includes('label="앞으로 돌리기"'), true);
  assert.equal(controllerSource.includes("이전 배치 상태로 되돌립니다."), true);
  assert.equal(controllerSource.includes("되돌린 배치 상태를 다시 적용합니다."), true);
  assert.equal(controllerSource.includes("disabled={!canUndoLayout}"), true);
  assert.equal(controllerSource.includes("disabled={!canRedoLayout}"), true);
  assert.equal(controllerSource.includes('aria-label="관계 유형 선택"'), true);
  assert.equal(controllerSource.includes("isRelationshipMenuOpen"), true);
  assert.equal(controllerSource.includes("relationshipOptions.map"), true);
  assert.equal(controllerSource.includes("RelationshipToolMenu"), true);
  assert.equal(controllerSource.includes('label="확대"'), true);
  assert.equal(controllerSource.includes('label="축소"'), true);
  assert.equal(controllerSource.includes('label="전체 화면"'), true);
  assert.equal(controllerSource.includes("캔버스를 단계적으로 확대합니다."), true);
  assert.equal(controllerSource.includes("캔버스를 단계적으로 축소합니다."), true);
  assert.equal(controllerSource.includes("좌측 업무 폴더와 캔버스까지 전체 화면으로 전환합니다."), true);
  assert.equal(controllerSource.includes("toggleCanvasFullscreen"), true);
  assert.equal(controllerSource.includes("toggleProjectWorkspaceFullscreen"), true);
  assert.equal(controllerSource.includes("requestFullscreen"), false);
  assert.equal(controllerSource.includes("document.exitFullscreen"), false);
  assert.equal(controllerSource.includes("fullscreenRootRef"), false);
  assert.equal(controllerSource.includes('<section ref={fullscreenRootRef}'), false);
  assert.equal(controllerSource.includes("Maximize2"), false);
  assert.equal(controllerSource.includes("FullscreenDiagonalIcon"), true);
  assert.equal(controllerSource.includes("M9 4H4v5"), true);
  assert.equal(controllerSource.includes("M4 4l6 6"), true);
  assert.equal(controllerSource.includes("M15 20h5v-5"), true);
  assert.equal(controllerSource.includes("M20 20l-6-6"), true);
  assert.equal(controllerSource.includes('label="화면 맞춤"'), false);
  assert.equal(controllerSource.includes("fitCanvas"), false);
  assert.equal(controllerSource.includes('label="자동 정렬"'), true);
  assert.equal(controllerSource.includes('description="테이블을 보기 좋게 자동 배치합니다."'), true);
  assert.equal(controllerSource.includes("handleArrangeDiagram"), true);
});

test("project workspace wraps server actions that return metadata as form-safe actions", () => {
  const formActionType = "type FormAction = (formData: FormData) => void | Promise<unknown>;";
  const serverFormActionType = "type ServerFormAction = (formData: FormData) => void | Promise<unknown>;";
  const folderTreeSource = readFileSync(new URL("./project-folder-tree.tsx", import.meta.url), "utf8");
  const currentEditLockFormActionSource = projectWorkspaceSource.slice(
    projectWorkspaceSource.indexOf("const withCurrentEditLockTokenFormAction = useCallback"),
    projectWorkspaceSource.indexOf("const withCurrentEditLockTokenMutationAction = useCallback"),
  );

  assert.equal(projectWorkspaceSource.includes(formActionType), true);
  assert.equal(projectWorkspaceSource.includes(serverFormActionType), true);
  assert.equal(projectWorkspaceSource.includes("createTableAction: ServerFormAction;"), true);
  assert.equal(projectWorkspaceSource.includes("const withCurrentEditLockTokenFormAction = useCallback((action: ServerFormAction) => async (formData: FormData) => {"), true);
  assert.equal(currentEditLockFormActionSource.includes("return action(formData);"), true);
  assert.equal(controllerSource.includes(formActionType), true);
  assert.equal(canvasSource.includes(formActionType), true);
  assert.equal(folderTreeSource.includes("type FormAction = (formData: FormData) => void | Promise<void>;"), true);
  assert.equal(folderTreeSource.includes("type CreateTableAction = (formData: FormData) => void | Promise<unknown>;"), true);
  assert.equal(folderTreeSource.includes("await createTableAction(formData);"), true);
  assert.equal(platformSource.includes("createdTableId: table.id"), true);
});

test("empty canvas offers the first folder creation action", () => {
  assert.equal(controllerSource.includes("onCreateFolderClick?: () => void;"), true);
  assert.equal(controllerSource.includes("첫 업무 폴더 만들기"), true);
  assert.equal(controllerSource.includes("onClick={onCreateFolderClick}"), true);
  assert.equal(projectWorkspaceSource.includes("onCreateFolderClick={() => setIsCreateFolderPanelOpen(true)}"), true);
});

test("canvas table creation uses panel mode and refreshes the loaded diagram", () => {
  const submitCreateTableSource = canvasSource.slice(
    canvasSource.indexOf("function submitCreateTable(formData: FormData)"),
    canvasSource.indexOf("const relationshipRenderCandidates", canvasSource.indexOf("function submitCreateTable(formData: FormData)")),
  );
  const createTableActionSource = platformSource.slice(
    platformSource.indexOf("export async function createTableAction"),
    platformSource.indexOf("export async function duplicateTableAction"),
  );

  assert.equal(submitCreateTableSource.includes('formData.set("panelMode", "1");'), true);
  assert.equal(submitCreateTableSource.includes("onStageCreateTable?.(formData);"), true);
  assert.equal(projectWorkspaceSource.includes("await createTableAction(formData)"), true);
  assert.equal(projectWorkspaceSource.includes("await reloadSelectedFolderDiagramRef.current?.()"), true);
  assert.equal(createTableActionSource.includes('const isPanelMode = formData.get("panelMode") === "1";'), true);
  assert.equal(createTableActionSource.includes("createdTableId: table.id"), true);
  assert.equal(createTableActionSource.includes("if (isPanelMode)"), true);
});

test("canvas table creation stages a pending table before manual save", () => {
  const submitCreateTableSource = canvasSource.slice(
    canvasSource.indexOf("function submitCreateTable(formData: FormData)"),
    canvasSource.indexOf("const relationshipRenderCandidates", canvasSource.indexOf("function submitCreateTable(formData: FormData)")),
  );

  assert.equal(canvasSource.includes("type CreateTableResult = {"), true);
  assert.equal(submitCreateTableSource.includes("onStageCreateTable?.(formData);"), true);
  assert.equal(projectWorkspaceSource.includes("stagePendingTableCreation("), true);
});

test("mobile workspace selection uses the folder tree icon for folder and table hierarchy", () => {
  assert.equal(projectWorkspaceSource.includes("FolderTree"), true);
  assert.equal(projectWorkspaceSource.includes("<FolderTree size={16} aria-hidden"), true);
  assert.equal(projectWorkspaceSource.includes('"업무 선택 열기"'), true);
  assert.equal(projectWorkspaceSource.includes("<FolderOpen size={16} aria-hidden className=\"shrink-0\" />"), false);
});

test("empty canvas centers the no-folder guidance", () => {
  assert.equal(controllerSource.includes('className="flex min-h-full items-center justify-center p-5"'), true);
  assert.equal(controllerSource.includes('className="w-full max-w-xl rounded-md border border-dashed border-border bg-surface px-4 py-10 text-center"'), true);
  assert.equal(controllerSource.includes('className="m-5 max-w-xl rounded-md border border-dashed border-border bg-surface px-4 py-10"'), false);
});

test("canvas toolbar bottom owns physical and logical display mode switching", () => {
  assert.equal(controllerSource.includes("getCanvasDisplayModeStorageKey"), true);
  assert.equal(controllerSource.includes('`weberd:project-canvas-display-mode:${projectId}`'), true);
  assert.equal(controllerSource.includes('type CanvasDisplayMode = "logical" | "physical" | "both"'), true);
  assert.equal(controllerSource.includes('useState<CanvasDisplayMode>("both")'), true);
  assert.equal(controllerSource.includes('const nextDisplayMode = isCanvasDisplayMode(storedDisplayMode) ? storedDisplayMode : "both"'), true);
  assert.equal(controllerSource.includes("CanvasDisplayModeButtons"), true);
  assert.equal(controllerSource.includes('aria-label="테이블 표시 방식"'), true);
  assert.equal(controllerSource.includes("isDisplayModeMenuOpen"), true);
  assert.equal(controllerSource.includes("setIsDisplayModeMenuOpen"), true);
  assert.equal(controllerSource.includes("toolbarRef"), true);
  assert.equal(controllerSource.includes('document.addEventListener("pointerdown", closeOpenToolMenus)'), true);
  assert.equal(controllerSource.includes('target.closest("[data-canvas-tool-menu-root]")'), true);
  assert.equal(controllerSource.includes("data-canvas-tool-menu-root"), true);
  assert.equal(controllerSource.includes("setIsDisplayModeMenuOpen(false)"), true);
  assert.equal(controllerSource.includes("setIsRelationshipMenuOpen(false)"), true);
  assert.equal(controllerSource.includes('label={`${option.label} 보기`}'), true);
  assert.equal(controllerSource.includes('title={`${option.label} 보기`}'), true);
  assert.equal(controllerSource.includes('aria-label={`테이블 표시 방식: ${activeOption.label} 보기`}'), true);
  assert.equal(controllerSource.includes("activeOption.icon"), true);
  assert.equal(controllerSource.includes("icon: <Tag size={16} aria-hidden />"), true);
  assert.equal(controllerSource.includes("icon: <Database size={16} aria-hidden />"), true);
  assert.equal(controllerSource.includes("icon: <BothDisplayModeIcon />"), true);
  assert.equal(controllerSource.includes("function BothDisplayModeIcon()"), true);
  assert.equal(controllerSource.includes('className="relative block size-[15px]"'), true);
  assert.equal(controllerSource.includes('<Tag className="absolute left-0 top-0" size={11} aria-hidden />'), true);
  assert.equal(controllerSource.includes('<Database className="absolute bottom-0 right-0" size={10} aria-hidden />'), true);
  assert.equal(controllerSource.includes("text-[10px] font-bold leading-none"), false);
  assert.equal(controllerSource.includes("Languages"), false);
  assert.equal(controllerSource.includes("Columns2"), false);
  assert.equal(controllerSource.includes("{activeOption.description}"), true);
  assert.equal(controllerSource.includes("title={option.description}"), false);
  assert.equal(controllerSource.includes("h-8 w-10"), false);
  assert.equal(controllerSource.includes('label: "논리"'), true);
  assert.equal(controllerSource.includes('label: "물리"'), true);
  assert.equal(controllerSource.includes('label: "둘다"'), true);
  assert.equal(controllerSource.includes("lg:mt-auto"), true);
  assert.equal(controllerSource.includes("overflow-x-auto"), true);
  assert.equal(controllerSource.includes("lg:overflow-visible"), true);
  assert.equal(controllerSource.includes("window.localStorage.getItem(canvasDisplayModeStorageKey)"), true);
  assert.equal(controllerSource.includes("window.localStorage.setItem(canvasDisplayModeStorageKey, displayMode)"), true);
  assert.equal(controllerSource.includes("displayMode={displayMode}"), true);
  assert.equal(controllerSource.includes("isOpen={isDisplayModeMenuOpen}"), true);
  assert.equal(controllerSource.includes("setIsRelationshipMenuOpen(false);"), true);
  assert.equal(controllerSource.includes("setIsDisplayModeMenuOpen((current) => !current);"), true);
  assert.equal(canvasSource.includes("displayMode?: CanvasDisplayMode"), true);
});

test("canvas table nodes render table and column names by display mode", () => {
  assert.equal(canvasModuleSource.includes('type CanvasDisplayMode = "logical" | "physical" | "both"'), true);
  assert.equal(canvasModuleSource.includes("displayName: string | null"), true);
  assert.equal(canvasModuleSource.includes("notNull: boolean"), true);
  assert.equal(canvasSource.includes('displayMode = "both"'), true);
  assert.equal(canvasModuleSource.includes("getDiagramTableNameParts"), true);
  assert.equal(canvasModuleSource.includes("getDiagramColumnNameParts"), true);
  assert.equal(canvasModuleSource.includes("bothDisplayModeMinimumTableWidth = 340"), true);
  assert.equal(canvasModuleSource.includes("getDisplayModeTableNodeWidth"), true);
  assert.equal(canvasModuleSource.includes("Math.max(width, bothDisplayModeMinimumTableWidth)"), true);
  assert.equal(canvasModuleSource.includes("getDisplayModeMinimumTableNodeWidth"), true);
  assert.equal(canvasSource.includes("const displayWidth = getDisplayModeTableNodeWidth(size.width, displayMode)"), true);
  assert.equal(canvasSource.includes("width: displayWidth"), true);
  assert.equal(canvasSource.includes("}, [displayMode, positions, sizes, visibleDiagram])"), true);
  assert.equal(canvasModuleSource.includes('displayMode === "physical"'), true);
  assert.equal(canvasModuleSource.includes('displayMode === "both"'), true);
  assert.equal(canvasSource.includes("tableNameParts.primary"), true);
  assert.equal(canvasSource.includes("tableNameParts.secondary"), true);
  assert.equal(canvasSource.includes("columnNameParts.primary"), true);
  assert.equal(canvasSource.includes("columnNameParts.secondary"), false);
  assert.equal(canvasSource.includes("columnNameParts.title"), true);
  assert.equal(canvasSource.includes("columnNameParts.primary}</span>"), true);
  assert.equal(canvasSource.includes("{columnNameParts.secondary ? ("), false);
  assert.equal(canvasSource.includes("KeyRound"), true);
  assert.equal(canvasModuleSource.includes('return "PK";'), true);
  assert.equal(canvasSource.includes("Asterisk"), true);
  assert.equal(canvasSource.includes("relative inline-flex size-4 items-center justify-center"), true);
  assert.equal(canvasSource.includes("column.notNull ? ("), true);
  assert.equal(canvasSource.includes('aria-label={`${column.name} 필수값`}'), true);
  assert.equal(canvasSource.includes('title="필수값"'), true);
  assert.equal(canvasSource.includes("border border-border-subtle bg-surface-muted text-accent"), false);
  assert.equal(canvasSource.includes("shrink-0 text-accent"), false);
  assert.equal(canvasSource.includes("absolute -right-1 -top-1"), true);
  assert.equal(canvasSource.includes(">NOT NULL</span>"), false);
  assert.equal(canvasSource.includes("flex min-w-0 items-center gap-1"), false);
  assert.equal(canvasSource.includes("min-w-0 truncate font-mono"), false);
  assert.equal(canvasSource.includes("flex min-w-0 items-center justify-end gap-1"), false);
});

test("canvas column constraint marker only treats primary keys as key columns", () => {
  const constraintLabelSource = canvasFormatSource.slice(
    canvasFormatSource.indexOf("export function getDiagramColumnConstraintLabel"),
    canvasFormatSource.indexOf("export function getDiagramTableNameParts"),
  );

  assert.equal(constraintLabelSource.includes("column.isPrimaryKey"), true);
  assert.equal(constraintLabelSource.includes("column.isUnique"), false);
  assert.equal(constraintLabelSource.includes("column.isIndexed"), false);
  assert.equal(constraintLabelSource.includes('return "PK";'), true);
  assert.equal(constraintLabelSource.includes('return "UQ";'), false);
  assert.equal(constraintLabelSource.includes('return "IDX";'), false);
});

test("project workspace fullscreen fills the browser viewport with a collapsed folder rail", () => {
  assert.equal(projectEditorWorkspaceSource.includes("readProjectWorkspaceFullscreen"), true);
  assert.equal(projectEditorWorkspaceSource.includes("isWorkspaceFullscreen"), true);
  assert.equal(projectEditorWorkspaceSource.includes("fixed inset-0 z-50"), true);
  assert.equal(projectEditorWorkspaceSource.includes("getProjectWorkspaceGridColumns(shouldShowCollapsedSidebar)"), true);
  assert.equal(projectEditorWorkspaceSource.includes("const hasCollapsedFolderItems = collapsedFolderItems.length > 0;"), true);
  assert.equal(projectEditorWorkspaceSource.includes("const shouldShowCollapsedSidebar = isWorkspaceFullscreen || isSidebarCollapsed;"), true);
  assert.equal(projectEditorWorkspaceSource.includes("업무 폴더로 이동"), true);
});

test("canvas layout changes are recorded for undo and redo", () => {
  assert.equal(controllerSource.includes("undoStack"), true);
  assert.equal(controllerSource.includes("redoStack"), true);
  assert.equal(controllerSource.includes("recordLayoutHistory"), true);
  assert.equal(controllerSource.includes("applyLayoutSnapshot"), true);
  assert.equal(controllerSource.includes("undoLayoutChange"), true);
  assert.equal(controllerSource.includes("redoLayoutChange"), true);
  assert.equal(controllerSource.includes("getDiagramLayoutSnapshot"), true);
  assert.equal(controllerSource.includes("getArrangedLayoutSnapshot"), true);
  assert.equal(controllerSource.includes("onLayoutChange={recordLayoutHistory}"), true);
  assert.equal(controllerSource.includes("layoutRevision"), true);
  assert.equal(controllerSource.includes("setLayoutRevision"), true);
  assert.equal(controllerSource.includes("key={`${displayDiagram.id}:${layoutRevision}:${canvasResetRevision}`}"), true);
  assert.equal(canvasSource.includes("onLayoutChange"), true);
  assert.equal(canvasSource.includes("layoutSnapshot"), false);
  assert.equal(canvasSource.includes("createLayoutSnapshot"), true);
});

test("auto arrange spaces tables from their measured size instead of fixed tight cells", () => {
  assert.equal(controllerSource.includes("const autoArrangeColumnGap = 96"), true);
  assert.equal(controllerSource.includes("const autoArrangeRowGap = 80"), true);
  assert.equal(controllerSource.includes("const autoArrangeColumns = 3"), true);
  assert.equal(controllerSource.includes("columnWidths[columnIndex] = Math.max(columnWidths[columnIndex], table.width)"), true);
  assert.equal(controllerSource.includes("rowHeights[rowIndex] = Math.max(rowHeights[rowIndex], table.height)"), true);
  assert.equal(controllerSource.includes("72 + columnOffsets[columnIndex]"), true);
  assert.equal(controllerSource.includes("72 + rowOffsets[rowIndex]"), true);
  assert.equal(controllerSource.includes("(index % 3) * 320"), false);
  assert.equal(controllerSource.includes("Math.floor(index / 3) * 240"), false);
});

test("canvas undo and redo apply layout outside stack state updaters", () => {
  const undoBody = getFunctionBody(controllerSource, "undoLayoutChange");
  const redoBody = getFunctionBody(controllerSource, "redoLayoutChange");

  assert.equal(/setUndoStack\(\([\s\S]*applyLayoutSnapshot/.test(undoBody), false);
  assert.equal(/setUndoStack\(\([\s\S]*setRedoStack/.test(undoBody), false);
  assert.equal(/setRedoStack\(\([\s\S]*applyLayoutSnapshot/.test(redoBody), false);
  assert.equal(/setRedoStack\(\([\s\S]*setUndoStack/.test(redoBody), false);
  assert.equal(undoBody.includes("applyLayoutSnapshot(previousSnapshot)"), true);
  assert.equal(redoBody.includes("applyLayoutSnapshot(nextSnapshot)"), true);
});

test("project header shows canvas save progress from async canvas saves", () => {
  assert.equal(projectHeaderSource.includes("ProjectSaveStatusIndicator"), false);
  assert.equal(projectSwitcherSource.includes("ProjectSaveStatusIndicator"), true);
  assert.equal(projectSwitcherSource.includes("idleText={latestUpdatedAtText ? `마지막 수정 · ${latestUpdatedAtText}` : undefined}"), true);
  assert.equal(projectSaveStatusSource.includes("weberd:project-save-status"), true);
  assert.equal(projectSaveStatusSource.includes("minimumSavingVisibleMs"), true);
  assert.equal(projectSaveStatusSource.includes("pendingDelayMs"), true);
  assert.equal(projectSaveStatusSource.includes("변경사항 저장 중"), true);
  assert.equal(projectSaveStatusSource.includes("저장됨 · 방금"), true);
  assert.equal(projectSaveStatusSource.includes("lastSavedAt"), true);
  assert.equal(projectSaveStatusSource.includes("저장 실패 · 다시 시도 필요"), true);
  assert.equal(projectSaveStatusSource.includes("저장 실패 · 재시도 중"), true);
  assert.equal(projectSaveStatusSource.includes("retryDelayMsList = [3000, 5000, 10000]"), true);
  assert.equal(projectSaveStatusSource.includes("재시도"), true);
  assert.equal(projectSaveStatusSource.includes("const [retryAction, setRetryAction] = useState<(() => Promise<unknown>) | null>(null);"), true);
  assert.equal(projectSaveStatusSource.includes('visibleStatus === "error" && retryAction'), true);
  assert.equal(projectSaveStatusSource.includes('visibleStatus === "error" && retryActionRef.current'), false);
  assert.equal(canvasSource.includes("onStageTableLayoutChanges?.("), true);
  assert.equal(controllerSource.includes("stageLayoutSnapshot(snapshot)"), true);
  assert.equal(projectWorkspaceSource.includes("CanvasSaveButton"), true);
  assert.equal(projectWorkspaceSource.includes("UnsavedCanvasChangesDialog"), true);
  assert.equal(projectWorkspaceSource.includes('operation: "CANVAS_LAYOUT_BATCH_SAVE"'), true);
  assert.equal(projectWorkspaceSource.includes("await updateTablePositionsAction(formData)"), true);
  assert.equal(canvasSource.includes("showSuccess: false"), false);
});

test("project save status exposes offline state without claiming queued saves", () => {
  assert.equal(projectSaveStatusSource.includes('"offline"'), true);
  assert.equal(projectSaveStatusSource.includes('window.addEventListener("offline"'), true);
  assert.equal(projectSaveStatusSource.includes('window.addEventListener("online"'), true);
  assert.equal(projectSaveStatusSource.includes("오프라인 · 저장할 수 없음"), true);
  assert.equal(projectSaveStatusSource.includes("연결 후 다시 저장됩니다"), false);
  assert.equal(projectSaveStatusSource.includes('throw new Error("offline")'), false);
  assert.equal(projectSaveStatusSource.includes('notifyProjectSaveStatus(projectId, "offline");\n      throw'), false);
});

test("canvas tool mode guidance appears in hover tooltips instead of a persistent badge", () => {
  assert.equal(controllerSource.includes("activeToolHint"), false);
  assert.equal(controllerSource.includes("tooltips"), false);
  assert.equal(controllerSource.includes("pointer-events-none absolute left-4 top-4"), false);
  assert.equal(controllerSource.includes("선택/편집 모드"), true);
  assert.equal(controllerSource.includes("테이블을 선택하거나 드래그해서 위치를 변경합니다."), true);
  assert.equal(controllerSource.includes("캔버스 이동 모드"), true);
  assert.equal(controllerSource.includes("빈 영역을 드래그해서 화면을 이동합니다."), true);
  assert.equal(controllerSource.includes("관계 생성 모드"), true);
  assert.equal(controllerSource.includes("테이블 또는 컬럼 핸들을 선택해 관계를 생성합니다."), true);
  assert.equal(controllerSource.includes("description="), true);
  assert.equal(controllerSource.includes("group-hover:opacity-100"), true);
  assert.equal(controllerSource.includes("group-focus-within:opacity-100"), false);
  assert.equal(controllerSource.includes("!isOpen && description ?"), true);
  assert.equal(controllerSource.includes("fixed left-2 right-2 top-[6.75rem]"), true);
  assert.equal(controllerSource.includes("lg:left-full lg:right-auto lg:top-1/2"), true);
  assert.equal(controllerSource.includes("w-64"), true);
  assert.equal(controllerSource.includes("-translate-y-1/2"), true);
  assert.equal(controllerSource.includes('role="tooltip"'), true);
  assert.equal(controllerSource.includes('aria-live="polite"'), false);
});

test("relationship tool icon shows explicit cardinality labels", () => {
  assert.equal(controllerSource.includes("getRelationshipIconLabels"), true);
  assert.equal(controllerSource.includes('relationshipType={relationshipType}'), true);
  assert.equal(controllerSource.includes('relationshipType={option}'), true);
  assert.equal(controllerSource.includes("const [leftLabel, rightLabel]"), true);
  assert.equal(controllerSource.includes("{leftLabel}"), true);
  assert.equal(controllerSource.includes("{rightLabel}"), true);
  assert.equal(controllerSource.includes('className="h-6 w-6"'), true);
});

test("relationship tool menu starts without a default selected cardinality", () => {
  assert.equal(controllerSource.includes('useState<RelationshipType | null>(null)'), true);
  assert.equal(controllerSource.includes('relationshipType={activeRelationshipType ?? undefined}'), true);
  assert.equal(controllerSource.includes('relationshipType: RelationshipType | null'), true);
  assert.equal(controllerSource.includes('const activeLabel = relationshipType ? getRelationshipCardinalityLabel(relationshipType) : null'), true);
  assert.equal(controllerSource.includes('const isSelected = relationshipType !== null && option === relationshipType'), true);
  assert.equal(controllerSource.includes('<RelationshipPlaceholderIcon />'), true);
  assert.equal(controllerSource.includes('useState<RelationshipType>("MANY_TO_ONE")'), false);
});

test("canvas viewport supports ctrl or meta wheel zoom", () => {
  assert.equal(controllerSource.includes("handleNativeCanvasWheel"), true);
  assert.equal(controllerSource.includes("event.ctrlKey || event.metaKey"), true);
  assert.equal(controllerSource.includes("WHEEL_ZOOM_SENSITIVITY"), true);
  assert.equal(controllerSource.includes("Math.exp(-deltaY * WHEEL_ZOOM_SENSITIVITY)"), true);
  assert.equal(controllerSource.includes("WHEEL_ZOOM_THRESHOLD"), false);
  assert.equal(controllerSource.includes("wheelZoomDeltaRef"), false);
  assert.equal(controllerSource.includes("event.preventDefault()"), true);
  assert.equal(controllerSource.includes('canvas.addEventListener("wheel", handleNativeCanvasWheel, { capture: true, passive: false })'), true);
  assert.equal(controllerSource.includes('canvas.removeEventListener("wheel", handleNativeCanvasWheel, { capture: true })'), true);
  assert.equal(controllerSource.includes("nextScale"), true);
  assert.equal(controllerSource.includes("clientX - rect.left"), true);
  assert.equal(controllerSource.includes("clientY - rect.top"), true);
  assert.equal(controllerSource.includes("onWheel={handleCanvasWheel}"), false);
});

test("canvas zoom scale persists per project in local storage", () => {
  assert.equal(controllerSource.includes("getCanvasZoomStorageKey"), true);
  assert.equal(controllerSource.includes('`weberd:project-canvas-zoom:${projectId}`'), true);
  assert.equal(controllerSource.includes("hasLoadedStoredScaleRef"), true);
  assert.equal(controllerSource.includes("window.localStorage.getItem(canvasZoomStorageKey)"), true);
  assert.equal(controllerSource.includes("window.localStorage.setItem(canvasZoomStorageKey, String(scale))"), true);
  assert.equal(controllerSource.includes("Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, storedScale))"), true);
});

test("canvas viewport supports trackpad pinch gesture zoom", () => {
  assert.equal(controllerSource.includes("type WebKitGestureEvent"), true);
  assert.equal(controllerSource.includes("gestureScaleRef"), true);
  assert.equal(controllerSource.includes("handleCanvasGestureStart"), true);
  assert.equal(controllerSource.includes("handleCanvasGestureChange"), true);
  assert.equal(controllerSource.includes('addEventListener("gesturestart"'), true);
  assert.equal(controllerSource.includes('addEventListener("gesturechange"'), true);
  assert.equal(controllerSource.includes("gestureEvent.scale / gestureScaleRef.current"), true);
  assert.equal(controllerSource.includes("applyCanvasZoom"), true);
});

test("canvas pan mode disables canvas object editing gestures", () => {
  assert.equal(canvasSource.includes("canvasPanActive?: boolean"), true);
  assert.equal(controllerSource.includes("canvasPanActive"), true);
  assert.equal(controllerSource.includes('activeTool === "pan"'), true);
  assert.equal(canvasSource.includes("if (canvasPanActive || relationshipToolActive || isCanvasAreaSelectionBlocked(event.target))"), true);
  assert.equal(canvasSource.includes("if (!canEdit || canvasPanActive || relationshipToolActive)"), true);
  assert.equal(canvasSource.includes("selected && !canvasPanActive && !relationshipToolActive"), true);
  assert.equal(canvasSource.includes("canEdit && !canvasPanActive && !relationshipToolActive"), true);
});

test("relationship tool creates relationships from canvas column handles", () => {
  assert.equal(controllerSource.includes('type ActiveTool = "select" | "pan" | "relationship"'), true);
  assert.equal(controllerSource.includes("activeTool === \"relationship\""), true);
  assert.equal(canvasSource.includes("relationshipToolActive"), true);
  assert.equal(canvasSource.includes("pendingRelationshipStart"), true);
  assert.equal(canvasSource.includes('formData.set("foreignKeyColumnId"'), true);
  assert.equal(canvasSource.includes('formData.set("referencedColumnId"'), true);
  assert.equal(canvasSource.includes('formData.set("panelMode", "1")'), true);
  assert.equal(canvasSource.includes("onCompleteRelationship"), true);
  assert.equal(canvasSource.includes("onStageCreateRelationship?.(formData)"), true);
});

test("canvas supports standalone text notes without relationship targeting", () => {
  assert.equal(controllerSource.includes('type ActiveTool = "select" | "pan" | "relationship" | "text"'), true);
  assert.equal(controllerSource.includes("TypeIcon"), true);
  assert.equal(controllerSource.includes('label="텍스트"'), true);
  assert.equal(controllerSource.includes("텍스트를 추가합니다."), true);
  assert.equal(controllerSource.includes("activeTool === \"text\""), true);
  assert.equal(canvasSource.includes("textNotes"), true);
  assert.equal(canvasSource.includes("createTextNoteAction"), true);
  assert.equal(canvasSource.includes("updateTextNoteAction"), true);
  assert.equal(canvasSource.includes("deleteTextNoteAction"), true);
  assert.equal(canvasSource.includes("textToolActive"), true);
  assert.equal(canvasSource.includes("data-canvas-text-note"), true);
  assert.equal(canvasSource.includes("TextNoteEditor"), true);
  assert.equal(canvasSource.includes("inset-0 z-40 flex items-center justify-center"), true);
  assert.equal(canvasSource.includes("fontSizeOptions"), true);
  assert.equal(canvasSource.includes("selectedTextNoteId"), true);
  assert.equal(canvasSource.includes("if (textToolActive)"), true);
  assert.equal(canvasSource.includes("selectRelationshipTable(note"), false);
  assert.equal(projectWorkspaceSource.includes("textNotes"), true);
});

test("canvas text notes use a bottom-right resize handle like table nodes", () => {
  assert.equal(canvasSource.includes("TextNoteResizeState"), true);
  assert.equal(canvasSource.includes("textNoteResizeState"), true);
  assert.equal(canvasSource.includes("data-canvas-text-note-resize-handle"), true);
  assert.equal(canvasSource.includes("텍스트 크기 조절"), true);
  assert.equal(canvasSource.includes("saveTextNoteSize"), true);
  assert.equal(canvasSource.includes("onStageTextNoteLayoutChange?.(textNoteId"), true);
  assert.equal(projectWorkspaceSource.includes('formData.set("width", String(change.width))'), true);
  assert.equal(projectWorkspaceSource.includes('formData.set("height", String(change.height))'), true);
  assert.equal(canvasSource.includes("minWidth: 120"), true);
  assert.equal(canvasSource.includes("minHeight: 48"), true);
  assert.equal(canvasSource.includes("border-r-2 border-b-2"), true);
});

test("canvas table details open on double click instead of single click", () => {
  const handleTableDoubleClickSource = canvasSource.slice(
    canvasSource.indexOf("function handleTableDoubleClick"),
    canvasSource.indexOf("function selectCanvasTable"),
  );

  assert.equal(canvasSource.includes("openTableDetails"), true);
  assert.equal(canvasSource.includes("selectCanvasTable(table.id, event)"), true);
  assert.equal(canvasSource.includes("onDoubleClick={(event) => {"), true);
  assert.equal(canvasSource.includes("handleTableDoubleClick(table.id, event)"), true);
  assert.equal(canvasSource.includes("data-canvas-column-row"), true);
  assert.equal(canvasSource.includes("data-canvas-constraint-trigger"), true);
  assert.equal(canvasSource.includes('target?.closest("[data-canvas-table-header]")'), false);
  assert.equal(canvasSource.includes('openTableDetails(tableId, { tab: "table" })'), true);
  assert.equal(canvasSource.includes("openTableDetails(tableId, { columnId, tab: \"columns\" })"), true);
  assert.equal(canvasSource.includes('openTableDetails(tableId, { tab: "relationships" })'), true);
  assert.equal(handleTableDoubleClickSource.includes("\n    openTableTabFromDoubleClick(tableId, event);\n  }"), true);
  assert.equal(canvasSource.includes("logProjectTableDetailDebug"), true);
  assert.equal(canvasSource.includes("canvas.doubleClick.received"), true);
  assert.equal(canvasSource.includes('params.set("tab", details.tab)'), true);
  assert.equal(canvasSource.includes('params.set("columnId", details.columnId)'), true);
  assert.equal(canvasSource.includes("onPointerUp={(event) => {"), true);
  assert.equal(canvasSource.includes("onPointerUp={(event) => {\\n                  const current"), false);
});

test("canvas tables support ctrl or shift multi selection", () => {
  assert.equal(canvasSource.includes("selectedCanvasTableIds"), true);
  assert.equal(canvasSource.includes("setFocusedTableIds"), true);
  assert.equal(canvasSource.includes("function selectCanvasTable"), true);
  assert.equal(canvasSource.includes("event.ctrlKey || event.metaKey || event.shiftKey"), true);
  assert.equal(canvasSource.includes("nextSelectedTableIds.delete(tableId)"), true);
  assert.equal(canvasSource.includes("nextSelectedTableIds.add(tableId)"), true);
  assert.equal(canvasSource.includes("selectedCanvasTableIds.has(table.id)"), true);
  assert.equal(canvasSource.includes("onSelectedTableIdsChange"), true);
  assert.equal(controllerSource.includes("onSelectedTableIdsChange"), true);
});

test("canvas drags selected tables together as one layout change", () => {
  assert.equal(canvasSource.includes("startTablePositions"), true);
  assert.equal(canvasSource.includes("getTableDragTargetIds(table.id)"), true);
  assert.equal(canvasSource.includes("getDraggedTablePositionUpdates"), true);
  assert.equal(canvasSource.includes("saveTablePositions("), true);
  assert.equal(canvasSource.includes("onStageTableLayoutChanges?.(stagedUpdates)"), true);
  assert.equal(canvasSource.includes("Object.fromEntries("), true);
  assert.equal(canvasSource.includes("positionUpdates.map(([tableId, nextPosition])"), true);
});

test("table keyboard deletion stages deletion locally until manual save", () => {
  assert.equal(canvasSource.includes("const visibleDiagram"), true);
  assert.equal(canvasSource.includes("onStageDeleteTables?.(tableIdsForDelete)"), true);
  assert.equal(projectWorkspaceSource.includes("await deleteTableAction(formData)"), true);
  assert.equal(projectWorkspaceSource.includes("stagePendingTableDeletions("), true);
  assert.equal(canvasSource.includes("onSelectCanvas?.()"), true);
});

test("table keyboard deletion handles every focused canvas table", () => {
  assert.equal(canvasSource.includes("getSelectedTableIdsForKeyboardDelete"), true);
  assert.equal(canvasSource.includes("tableIdsForDelete"), true);
  assert.equal(canvasSource.includes("onStageDeleteTables?.(tableIdsForDelete)"), true);
  assert.equal(canvasSource.includes("tableIdsForDelete.forEach((tableIdForDelete)"), true);
});

test("deleting canvas tables show an inline progress bar", () => {
  assert.equal(canvasSource.includes("weberd-table-delete-progress"), true);
  assert.equal(canvasSource.includes('aria-label={isDeletingTable ? "테이블 삭제 중" : undefined}'), true);
  assert.equal(canvasSource.includes("data-canvas-table-delete-progress"), true);
});

test("canvas supports drag area selection for tables", () => {
  assert.equal(canvasSource.includes("SelectionBoxState"), true);
  assert.equal(canvasSource.includes("selectionBox"), true);
  assert.equal(canvasSource.includes("startCanvasAreaSelection"), true);
  assert.equal(canvasSource.includes("updateCanvasAreaSelection"), true);
  assert.equal(canvasSource.includes("completeCanvasAreaSelection"), true);
  assert.equal(canvasSource.includes("isCanvasAreaSelectionBlocked"), true);
  assert.equal(canvasSource.includes('closest("[data-canvas-table-node], [data-canvas-text-note], a, button, input, textarea, select")'), true);
  assert.equal(canvasSource.includes("getTablesInSelectionBox"), true);
  assert.equal(canvasModuleSource.includes("doesRectIntersect"), true);
  assert.equal(canvasSource.includes("data-canvas-table-node"), true);
  assert.equal(canvasSource.includes("clearCanvasTableSelection"), true);
  assert.equal(canvasSource.includes("setFocusedTableIds(new Set())"), true);
  assert.equal(canvasSource.includes("event.preventDefault();\n    event.currentTarget.setPointerCapture(event.pointerId);"), true);
  assert.equal(canvasSource.includes('className="absolute left-0 top-0 select-none"'), true);
  assert.equal(canvasSource.includes('aria-label="테이블 영역 선택"'), true);
  assert.equal(canvasSource.includes("border-accent bg-accent-muted/30"), true);
});

test("canvas supports copying and pasting the selected table without relationships", () => {
  assert.equal(canvasSource.includes("duplicateTableAction"), true);
  assert.equal(canvasSource.includes("useToast"), true);
  assert.equal(canvasSource.includes("type DuplicateTableResult"), true);
  assert.equal(canvasSource.includes("copiedTableIdRef"), true);
  assert.equal(canvasSource.includes("handleTableClipboardShortcut"), true);
  assert.equal(canvasSource.includes("isEditableShortcutTarget(event.target)"), true);
  assert.equal(canvasSource.includes('key === "c"'), true);
  assert.equal(canvasSource.includes('key !== "v"'), true);
  assert.equal(canvasSource.includes("const copiedTableId = copiedTableIdRef.current"), true);
  assert.equal(canvasSource.includes("onStageDuplicateTable?.(copiedTableId)"), true);
  assert.equal(projectWorkspaceSource.includes("await duplicateTableAction(formData)"), true);
  assert.equal(controllerSource.includes("duplicateTableAction"), true);
  assert.equal(platformSource.includes("const isPanelMode = formData.get(\"panelMode\") === \"1\";"), true);
  assert.equal(platformSource.includes("duplicatedTable: toDuplicatedTableResult(table)"), true);
});

test("canvas column type shows length and scale when available", () => {
  assert.equal(canvasModuleSource.includes("formatDiagramColumnType"), true);
  assert.equal(canvasModuleSource.includes("length: number | null"), true);
  assert.equal(canvasModuleSource.includes("precision: number | null"), true);
  assert.equal(canvasModuleSource.includes("scale: number | null"), true);
  assert.equal(canvasModuleSource.includes("`${column.type}(${sizeParts.join(\", \")})`"), true);
  assert.equal(canvasSource.includes("{formatDiagramColumnType(column)}"), true);
  assert.equal(controllerSource.includes("length: number | null"), true);
  assert.equal(controllerSource.includes("precision: number | null"), true);
  assert.equal(controllerSource.includes("scale: number | null"), true);
});

test("relationship tool supports table-to-table relationship creation", () => {
  assert.equal(canvasSource.includes("selectRelationshipTable"), true);
  assert.equal(canvasSource.includes("pendingRelationshipStart.tableId"), true);
  assert.equal(canvasSource.includes("setRelationshipDialog"), true);
  assert.equal(canvasSource.includes("createRelationshipFromDialog"), true);
  assert.equal(canvasSource.includes("createManyToManyRelationship"), true);
  assert.equal(canvasSource.includes("첫 번째 선택"), true);
  assert.equal(canvasSource.includes("부모 테이블"), true);
  assert.equal(canvasSource.includes("자식/FK 테이블"), true);
  assert.equal(canvasSource.includes('name="createUniqueConstraint"'), true);
  assert.equal(canvasSource.includes("FK 컬럼에 UK 제약조건도 함께 생성합니다."), true);
});

test("relationship lines render one-to-many cardinality markers", () => {
  assert.equal(canvasSource.includes("getOrthogonalRelationshipRoute"), true);
  assert.equal(canvasSource.includes('id="relationship-one"'), true);
  assert.equal(canvasSource.includes('orient="auto-start-reverse"'), true);
  assert.equal(canvasSource.includes('refX="9" refY="9"'), true);
  assert.equal(canvasSource.includes('d="M9 2 L9 16"'), true);
  assert.equal(canvasSource.includes('id="relationship-many-start"'), true);
  assert.equal(canvasSource.includes('id="relationship-many-end"'), true);
  assert.equal(canvasSource.includes('id="relationship-many-start-selected"'), true);
  assert.equal(canvasSource.includes('id="relationship-many-end-selected"'), true);
  assert.equal(canvasSource.includes('orient="auto" refX="3" refY="11"'), true);
  assert.equal(canvasSource.includes('refX="17" refY="11"'), true);
  assert.equal(canvasSource.includes('d="M3 3 L17 11 L3 19 M17 11 L3 11"'), true);
  assert.equal(canvasSource.includes('d="M17 3 L3 11 L17 19 M3 11 L17 11"'), true);
  assert.equal(canvasSource.includes("<path"), true);
  assert.equal(canvasSource.includes('markers.start === "many" ? `relationship-many-start${markerSuffix}` : `relationship-one${markerSuffix}`'), true);
  assert.equal(canvasSource.includes('markers.end === "many" ? `relationship-many-end${markerSuffix}` : `relationship-one${markerSuffix}`'), true);
  assert.equal(canvasSource.includes("markerEnd={`url(#${endMarkerId})`}"), true);
  assert.equal(canvasSource.includes("markerStart={`url(#${startMarkerId})`}"), true);
  assert.equal(canvasSource.includes("relationshipMarkerGap"), false);
  assert.equal(canvasSource.includes("sourceMarkerGap:"), false);
  assert.equal(canvasSource.includes("targetMarkerGap:"), false);
  assert.equal(canvasSource.includes("labelHeight"), false);
  assert.equal(canvasSource.includes("labelWidth"), false);
  assert.equal(canvasSource.includes("labelFontSize"), false);
  assert.equal(canvasSource.includes("x={labelX - labelWidth / 2}"), false);
  assert.equal(canvasSource.includes("y={labelY - labelHeight / 2}"), false);
});

test("selected relationship lines expose draggable orthogonal segment handles", () => {
  assert.equal(canvasSource.includes("relationshipBendOffsets"), false);
  assert.equal(canvasSource.includes("relationshipBendDragRef"), false);
  assert.equal(canvasSource.includes("startRelationshipBendDrag"), false);
  assert.equal(canvasSource.includes("updateRelationshipBendDrag"), false);
  assert.equal(canvasSource.includes("getDraggableRelationshipRouteSegments(routeSegments).map"), false);
  assert.equal(canvasSource.includes("getLongestRelationshipRouteSegmentsByOrientation"), false);
  assert.equal(canvasSource.includes("getEndpointRelationshipRouteSegments"), false);
  assert.equal(canvasSource.includes("horizontalSegments"), false);
  assert.equal(canvasSource.includes("verticalSegments"), false);
  assert.equal(canvasSource.includes("data-relationship-bend-handle"), false);
  assert.equal(canvasSource.includes("data-relationship-route-segment"), false);
  assert.equal(canvasSource.includes('dragAxis: "both"'), false);
  assert.equal(canvasSource.includes("<circle cx={bendX}"), false);
  assert.equal(canvasSource.includes("strokeDasharray"), false);
  assert.equal(canvasSource.includes("relationshipRouteDragState"), true);
  assert.equal(canvasSource.includes("relationshipRouteDragCleanupRef"), true);
  assert.equal(canvasSource.includes("startRelationshipRouteDrag"), true);
  assert.equal(canvasSource.includes("updateRelationshipRouteDrag"), true);
  assert.equal(canvasSource.includes("completeRelationshipRouteDrag"), true);
  assert.equal(canvasSource.includes('window.addEventListener("pointermove"'), true);
  assert.equal(canvasSource.includes('window.addEventListener("pointerup"'), true);
  assert.equal(canvasSource.includes('orientation === "horizontal" ? "cursor-ns-resize" : "cursor-ew-resize"'), true);
  assert.equal(canvasSource.includes("relationshipHandleSegments: getRelationshipRouteHandleSegments(routeSegments)"), true);
  assert.equal(canvasSource.includes("const relationshipCornerHandles = getRelationshipRouteCornerHandles(routeSegments)"), false);
  assert.equal(canvasSource.includes("relationshipHandleSegments.map((segment)"), true);
  assert.equal(canvasSource.includes("relationshipCornerHandles.map((corner)"), false);
  assert.equal(canvasSource.includes("data-canvas-relationship-route-offset-key={dragOffsetKey}"), true);
  assert.equal(canvasSource.includes("data-canvas-relationship-route-segment-id={segment.id}"), true);
  assert.equal(canvasSource.includes('data-canvas-relationship-route-target="corner"'), false);
  assert.equal(canvasSource.includes('data-canvas-relationship-route-target="corner-handle"'), false);
  assert.equal(canvasSource.includes("segment.id"), true);
  assert.equal(canvasSource.includes("stroke=\"transparent\""), true);
  assert.equal(canvasSource.includes("fill=\"var(--surface)\""), true);
});

test("relationship route offset persistence saves selected segment drag offsets", () => {
  assert.match(prismaSchemaSource, /routeBendOffsetX\s+Float\s+@default\(0\)/);
  assert.match(prismaSchemaSource, /routeBendOffsetY\s+Float\s+@default\(0\)/);
  assert.match(prismaSchemaSource, /routeSourceOffsetY\s+Float\s+@default\(0\)/);
  assert.match(prismaSchemaSource, /routeTargetOffsetX\s+Float\s+@default\(0\)/);
  assert.match(prismaSchemaSource, /routeTargetOffsetY\s+Float\s+@default\(0\)/);
  assert.match(prismaSchemaSource, /routeTargetCornerOffsetY\s+Float\s+@default\(0\)/);
  assert.equal(platformSchemaSource.includes("export const updateRelationshipRouteSchema = z.object({"), true);
  assert.equal(platformSource.includes("export async function updateRelationshipRouteAction(formData: FormData)"), true);
  assert.equal(platformSource.includes('summary: getHistorySummary({ targetName: name, targetKind: "관계", action: "위치 이동" })'), true);
  assert.equal(queriesSource.includes("routeBendOffsetX"), true);
  assert.equal(queriesSource.includes("routeBendOffsetY"), true);
  assert.equal(queriesSource.includes("routeSourceOffsetY"), true);
  assert.equal(queriesSource.includes("routeTargetOffsetX"), true);
  assert.equal(queriesSource.includes("routeTargetOffsetY"), true);
  assert.equal(queriesSource.includes("routeTargetCornerOffsetY"), true);
  assert.equal(projectWorkspaceSource.includes("routeBendOffsetX: relationship.routeBendOffsetX"), true);
  assert.equal(projectWorkspaceSource.includes("routeBendOffsetY: relationship.routeBendOffsetY"), true);
  assert.equal(projectWorkspaceSource.includes("routeSourceOffsetY: relationship.routeSourceOffsetY"), true);
  assert.equal(projectWorkspaceSource.includes("routeTargetOffsetX: relationship.routeTargetOffsetX"), true);
  assert.equal(projectWorkspaceSource.includes("routeTargetOffsetY: relationship.routeTargetOffsetY"), true);
  assert.equal(projectWorkspaceSource.includes("routeTargetCornerOffsetY: relationship.routeTargetCornerOffsetY"), true);
  assert.equal(projectPageSource.includes("updateRelationshipRouteAction"), true);
  assert.equal(controllerSource.includes("updateRelationshipRouteAction: FormAction"), true);
  assert.equal(controllerSource.includes("updateRelationshipRouteAction={updateRelationshipRouteAction}"), true);
  assert.equal(canvasSource.includes("updateRelationshipRouteAction: FormAction"), true);
  assert.equal(canvasSource.includes("currentOffset: RelationshipBendOffset;"), false);
  assert.equal(canvasSource.includes("getRelationshipBendOffset(relationship)"), false);
  assert.equal(canvasSource.includes("getSnappedRelationshipBendOffset(dragState)"), false);
  assert.equal(canvasSource.includes("relationshipRouteDetourOffset"), false);
  assert.equal(canvasSource.includes("relationshipRouteDragThreshold"), false);
  assert.equal(canvasSource.includes("relationshipRoutePositions"), true);
  assert.equal(canvasSource.includes("obstacleTables"), false);
  assert.equal(canvasSource.includes("routeSegments.flatMap"), true);
  assert.equal(canvasSource.includes("overflow-visible"), true);
  assert.equal(canvasSource.includes("y: dragState.startOffset.y"), false);
  assert.equal(canvasSource.includes("onStageRelationshipRouteChange?.(relationshipId"), true);
  assert.equal(projectWorkspaceSource.includes('formData.set("relationshipId", relationshipId)'), true);
  assert.equal(projectWorkspaceSource.includes('formData.set("bendOffsetX", String(offset.x))'), true);
  assert.equal(projectWorkspaceSource.includes('formData.set("bendOffsetY", String(offset.y))'), true);
  assert.equal(projectWorkspaceSource.includes('formData.set("sourceOffsetY", String(offset.sourceY))'), true);
  assert.equal(projectWorkspaceSource.includes('formData.set("targetOffsetX", String(offset.targetX))'), true);
  assert.equal(projectWorkspaceSource.includes('formData.set("targetOffsetY", String(offset.targetY))'), true);
  assert.equal(projectWorkspaceSource.includes('formData.set("targetCornerOffsetY", String(offset.targetCornerY))'), true);
  assert.equal(canvasSource.includes("[state.relationshipId]: nextOffset"), true);
  assert.equal(canvasSource.includes("void updateRelationshipRouteAction(formData)"), false);
});

test("relationship route handle circles render above transparent segment hitboxes", () => {
  const hitboxRenderIndex = canvasSource.indexOf("relationshipHandleSegments.map((segment) => {");
  const circleRenderIndex = canvasSource.indexOf("relationshipHandleSegments.map((segment) => {", hitboxRenderIndex + 1);

  assert.notEqual(hitboxRenderIndex, -1);
  assert.notEqual(circleRenderIndex, -1);
  assert.equal(hitboxRenderIndex < circleRenderIndex, true);
  assert.equal(canvasSource.indexOf("<path", hitboxRenderIndex) < canvasSource.indexOf("<circle", circleRenderIndex), true);
});

test("selected relationship lines render above other relationship lines", () => {
  assert.equal(canvasSource.includes("const renderedRelationships = selectedRelationshipId"), true);
  assert.equal(canvasSource.includes("[...canvasDiagram.relationships].sort"), true);
  assert.equal(canvasSource.includes("firstRelationship.id === selectedRelationshipId"), true);
  assert.equal(canvasSource.includes("secondRelationship.id === selectedRelationshipId"), true);
  assert.equal(canvasSource.includes("renderedRelationships.map((relationship)"), true);
  assert.equal(canvasSource.includes("canvasDiagram.relationships.map((relationship)"), false);
});

test("selected relationship route handles render above table nodes", () => {
  const tableNodeRenderIndex = canvasSource.indexOf("data-canvas-table-node");
  const overlayRenderIndex = canvasSource.indexOf("data-canvas-selected-relationship-route-overlay");

  assert.notEqual(tableNodeRenderIndex, -1);
  assert.notEqual(overlayRenderIndex, -1);
  assert.equal(tableNodeRenderIndex < overlayRenderIndex, true);
  assert.equal(canvasSource.includes('className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"'), true);
  assert.equal(canvasSource.includes("renderRelationshipRouteHandleElements("), true);
});

test("relationship lines open relationships tab on double click", () => {
  assert.equal(canvasSource.includes("openRelationshipDetailsFromDoubleClick"), true);
  assert.equal(canvasSource.includes("onDoubleClick={(event) => openRelationshipDetailsFromDoubleClick(relationship, event)}"), true);
  assert.equal(canvasSource.includes("openTableDetails(relationship.foreignKeyTableId"), true);
  assert.equal(canvasSource.includes("relationshipId: relationship.id"), true);
  assert.equal(canvasSource.includes('params.set("relationshipId", details.relationshipId)'), true);
  assert.equal(projectWorkspaceSource.includes("relationshipId: details?.relationshipId"), true);
});

test("canvas relationship deletion updates local state without refreshing the route", () => {
  assert.equal(canvasSource.includes("onStageDeleteRelationship?.(selectedRelationshipId)"), true);
  assert.equal(projectWorkspaceSource.includes("await deleteRelationshipAction(formData)"), true);
  assert.equal(projectWorkspaceSource.includes("stagePendingRelationshipDeletion("), true);
  assert.equal(canvasSource.includes("handleSelectedRelationshipDeleteShortcut"), true);
  assert.equal(canvasSource.includes("selectedRelationshipId"), true);
  assert.equal(canvasSource.includes("deleteSelectedRelationship"), false);
  assert.equal(canvasSource.includes("Trash2"), false);
  assert.equal(canvasSource.includes('aria-label={isDeletingRelationship ? "관계 삭제 중" : "관계 삭제"}'), false);
  assert.equal(canvasSource.includes("aria-busy={isDeletingRelationship}"), false);
  assert.equal(canvasSource.includes('transform: "translate(-50%, -50%)"'), false);
  assert.equal(canvasSource.includes("weberd-relationship-delete-progress"), false);
  assert.equal(canvasSource.includes('{isDeletingRelationship ? "삭제 중" : "관계 삭제"}'), false);
  assert.equal(canvasSource.includes("router.refresh()"), false);
  assert.equal(controllerSource.includes("await deleteRelationshipAction(formData)"), true);
  assert.equal(controllerSource.includes("void deleteRelationshipAction(formData)"), false);
  assert.equal(controllerSource.includes("onRelationshipDeleted"), true);
  assert.equal(projectWorkspaceSource.includes("reloadSelectedFolderDiagram"), true);
});

test("relationship tab resyncs when reloaded relationship data changes", () => {
  assert.equal(tableManagementSource.includes("const relationships = table.relationships.filter"), true);
  assert.equal(tableManagementSource.includes("deletedRelationshipIds.includes(relationship.id)"), true);
});

test("relationship deletion reloads ERD data without using cached folder responses", () => {
  assert.equal(projectWorkspaceSource.includes('cache: "no-store"'), true);
});

test("relationship tab displays physical table and column names", () => {
  assert.equal(tableManagementSource.includes("const name = `${tableName}.${columnName}`"), true);
  assert.equal(tableManagementSource.includes("{foreignKeyLabel.name}"), true);
  assert.equal(tableManagementSource.includes("→ {referencedLabel.name}"), true);
  assert.equal(tableManagementSource.includes("relationship.foreignKeyTable.displayName || relationship.foreignKeyTable.name"), false);
  assert.equal(tableManagementSource.includes("relationship.referencedTable.displayName || relationship.referencedTable.name"), false);
});

test("relationship tab shows display name as secondary context", () => {
  assert.equal(tableManagementSource.includes("getRelationshipEndpointLabel"), true);
  assert.equal(tableManagementSource.includes("relationship.foreignKeyTable.displayName"), true);
  assert.equal(tableManagementSource.includes("relationship.referencedTable.displayName"), true);
  assert.equal(tableManagementSource.includes("({foreignKeyLabel.display})"), true);
  assert.equal(tableManagementSource.includes("({referencedLabel.display})"), true);
});

test("table management layer header follows canvas table title order", () => {
  assert.equal(tableManagementSource.includes("{currentTable.displayName || currentTable.name}"), true);
  assert.equal(tableManagementSource.includes("{currentTable.displayName ? ("), true);
  assert.equal(tableManagementSource.includes("{currentTable.name}</p>"), true);
});

test("table management column saves update canvas table columns locally", () => {
  assert.equal(projectWorkspaceSource.includes("updateProjectTableColumns"), true);
  assert.equal(projectWorkspaceSource.includes("toProjectColumnFromTableManagementColumn"), true);
  assert.equal(controllerSource.includes("onTableColumnsChange"), true);
  assert.equal(controllerSource.includes("onColumnsChanged"), true);
  assert.equal(canvasSource.includes("{formatDiagramColumnType(column)}"), true);
});

test("minimap is fixed outside the scrollable and scaled canvas content", () => {
  assert.equal(canvasSource.includes("<DiagramMiniMap"), false);
  assert.equal(canvasSource.includes("sticky bottom-4 float-right"), false);
  assert.equal(controllerSource.includes("<DiagramMiniMap"), true);
  assert.equal(controllerSource.includes('className="absolute bottom-14 right-2'), true);
  assert.equal(controllerSource.includes("sm:bottom-4 sm:right-4"), true);
});

test("minimap overlay toggles visibility and supports viewport dragging", () => {
  assert.equal(controllerSource.includes("isMiniMapCollapsed"), true);
  assert.equal(controllerSource.includes("setIsMiniMapCollapsed"), true);
  assert.equal(controllerSource.includes('aria-label="미니맵 펼치기"'), true);
  assert.equal(controllerSource.includes("zoomPercentText"), true);
  assert.equal(controllerSource.includes("zoomPercentText={zoomPercentText}"), true);
  assert.equal(controllerSource.includes("setCanvasZoomPreset"), true);
  assert.equal(controllerSource.includes("onSelectZoomPreset={setCanvasZoomPreset}"), true);
  assert.equal(controllerSource.includes("mt-auto min-w-8"), false);
  assert.equal(controllerSource.includes("onToggleCollapse={() => setIsMiniMapCollapsed(true)}"), true);
  assert.equal(canvasSource.includes('aria-label="미니맵 접기"'), true);
  assert.equal(canvasSource.includes("<span>미니맵</span>"), false);
  assert.equal(canvasSource.includes('aria-label="미니맵"'), true);
  assert.equal(canvasSource.includes("<MapIcon size={14} aria-hidden />"), true);
  assert.equal(canvasSource.includes('aria-label="확대 배율 선택"'), true);
  assert.equal(canvasSource.includes("onSelectZoomPreset?: (scale: number) => void"), true);
  assert.equal(canvasSource.includes("const zoomPresetOptions = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;"), true);
  assert.equal(canvasSource.includes("formatZoomPresetLabel(preset)"), true);
  assert.equal(canvasSource.includes("setIsZoomPresetMenuOpen"), true);
  assert.equal(canvasSource.includes("onSelectZoomPreset?.(preset)"), true);
  assert.equal(canvasSource.includes("zoomPercentText: string"), true);
  assert.equal(canvasSource.includes("{zoomPercentText}"), true);
  assert.equal(canvasSource.includes("onToggleCollapse?: () => void"), true);
  assert.equal(canvasSource.includes("{tables.length}개"), false);
  assert.equal(controllerSource.includes("scrollMetrics"), true);
  assert.equal(controllerSource.includes("moveMiniMapViewport"), true);
  assert.equal(controllerSource.includes("onMoveViewport={moveMiniMapViewport}"), true);
  assert.equal(canvasSource.includes("getMiniMapViewportRect"), true);
  assert.equal(canvasSource.includes("getCanvasScrollForMiniMapPoint"), true);
  assert.equal(canvasSource.includes('aria-label="현재 캔버스 보기 영역"'), true);
  assert.equal(canvasSource.includes("onPointerDown={handleMiniMapPointerDown}"), true);
});

test("minimap renders tables and viewport only without relationship lines", () => {
  assert.notEqual(miniMapSource.length, canvasSource.length);
  assert.equal(miniMapSource.includes("miniMapRelationshipRenderLimit"), false);
  assert.equal(controllerSource.includes("relationships={diagram.relationships}"), false);
  assert.equal(miniMapSource.includes("relationships: DiagramRelationship[];"), false);
  assert.equal(miniMapSource.includes("shouldRenderMiniMapRelationships"), false);
  assert.equal(miniMapSource.includes("<line"), false);
});

test("resize handles use subtle corner border accents instead of icons", () => {
  assert.equal(controllerSource.includes("miniMapSize"), true);
  assert.equal(controllerSource.includes("defaultMiniMapWidth"), true);
  assert.equal(controllerSource.includes("onResize={setMiniMapSize}"), true);
  assert.equal(canvasSource.includes("getNextMiniMapSize"), true);
  assert.equal(canvasSource.includes('aria-label="미니맵 크기 조절"'), true);
  assert.equal(canvasSource.includes("테이블 크기 조절"), true);
  assert.equal(canvasSource.includes("handleResizePointerDown"), true);
  assert.equal(canvasSource.includes("cursor-nwse-resize"), true);
  assert.equal(canvasSource.includes("Grip"), false);
  assert.equal(canvasSource.includes("-left-2 -top-2"), false);
  assert.equal(canvasSource.includes("border-l-2 border-t-2"), true);
  assert.equal(canvasSource.includes("border-r-2 border-b-2"), true);
  assert.equal(canvasSource.includes("Math.max(minTableNodeHeight, minimumHeight)"), false);
  assert.equal(canvasSource.includes("getMinimumTableNodeHeight"), true);
  assert.equal(canvasSource.includes("minHeight: minimumResizeHeight"), true);
  assert.equal(canvasSource.includes("minWidth: minimumResizeWidth"), true);
  assert.equal(canvasSource.includes("fitTableHeightToColumns"), true);
  assert.equal(canvasSource.includes("targetHeight"), true);
  assert.equal(canvasSource.includes("getNextTableNodeSize({"), true);
  assert.equal(canvasSource.includes("deltaY: nextHeight - currentHeight"), true);
  assert.equal(canvasSource.includes("getFullTableColumnHeight"), true);
  assert.equal(canvasModuleSource.includes("getFullTableNodeHeight({ columnCount: table.columns.length })"), true);
  assert.equal(canvasSource.includes("getMaximumTableNodeHeight"), true);
  assert.equal(canvasSource.includes("maxHeight: maximumResizeHeight"), true);
  assert.equal(canvasSource.includes("onDoubleClick"), true);
  assert.equal(canvasSource.includes("onClick={(event) => {\n                      event.preventDefault();\n                      event.stopPropagation();\n                    }}"), true);
  assert.equal(canvasSource.includes("컬럼 높이에 맞추기"), true);
  assert.equal(canvasSource.includes("event.stopPropagation();\n\n                      if (event.detail > 1)"), true);
});

test("canvas toolbar becomes horizontal in the one-column project layout", () => {
  assert.equal(controllerSource.includes("flex min-h-0 min-w-0 flex-1 flex-col bg-surface lg:flex-row"), true);
  assert.equal(controllerSource.includes("flex gap-2 overflow-x-auto border-b border-border-subtle bg-surface-muted px-2 py-2 lg:min-h-0 lg:flex-col"), true);
  assert.equal(controllerSource.includes("h-8 w-px shrink-0 bg-border-subtle lg:h-px lg:w-full"), true);
});

test("canvas tool explanations appear below the mobile toolbar and beside the desktop toolbar", () => {
  assert.equal(controllerSource.includes("canvasToolTooltipClass"), true);
  assert.equal(controllerSource.includes("fixed left-2 right-2 top-[6.75rem]"), true);
  assert.equal(controllerSource.includes("lg:absolute lg:left-full lg:right-auto lg:top-1/2"), true);
  assert.equal(controllerSource.includes("canvasToolMenuClass"), true);
  assert.equal(controllerSource.includes("canvasToolMenuTopClass"), true);
  assert.equal(controllerSource.includes("canvasToolMenuBottomClass"), true);
  assert.equal(controllerSource.includes("canvasToolMenuButtonClass"), true);
  assert.equal(controllerSource.includes("activeCanvasToolMenuButtonClass"), true);
  assert.equal(controllerSource.includes("CanvasToolOptionTooltip"), true);
  assert.equal(controllerSource.includes("canvasToolOptionTooltipClass"), true);
  assert.equal(controllerSource.includes("peer-hover:opacity-100"), true);
  assert.equal(controllerSource.includes("group-focus-within:opacity-100"), false);
  assert.equal(controllerSource.includes("peer-focus:opacity-100"), false);
  assert.equal(controllerSource.includes("className={`peer ${isSelected ? activeCanvasToolMenuButtonClass : canvasToolMenuButtonClass}`"), true);
  assert.equal(controllerSource.includes("relationshipOptionDescriptions"), true);
  assert.equal(controllerSource.includes("relationshipOptionDescriptions[option]"), true);
  assert.equal(controllerSource.includes('title={`${label} 관계 생성`}'), true);
  assert.equal(controllerSource.includes('title={`${option.label} 보기`}'), true);
  assert.equal(controllerSource.includes("border-border-subtle bg-surface text-text-secondary shadow-sm"), true);
  assert.equal(controllerSource.includes("fixed left-2 top-[6.75rem]"), true);
  assert.equal(controllerSource.includes("lg:absolute lg:left-full lg:ml-2"), true);
  assert.equal(controllerSource.includes("lg:top-0"), true);
  assert.equal(controllerSource.includes("lg:top-auto"), true);
  assert.equal(controllerSource.includes("lg:bottom-0"), true);
  assert.equal(controllerSource.includes("lg:bottom-auto"), true);
  assert.equal(controllerSource.includes('className="group relative inline-flex"'), true);
  assert.equal(controllerSource.includes("inline-flex size-8 items-center justify-center rounded-md border"), true);
  assert.equal(controllerSource.includes("className={canvasToolTooltipClass}"), true);
  assert.equal(controllerSource.includes("className={canvasToolMenuTopClass}"), true);
  assert.equal(controllerSource.includes("className={canvasToolMenuBottomClass}"), true);
  assert.equal(controllerSource.includes("relationshipMenuClass"), false);
});
