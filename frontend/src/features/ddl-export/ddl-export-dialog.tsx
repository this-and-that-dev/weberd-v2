"use client";

import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCopy,
  SquareCheckBig,
  SquareDashed,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DbmsBadge } from "@/components/ui/dbms-badge";
import { generateDdl } from "./ddl-generator";
import { generateDml } from "./dml-generator";
import {
  DEFAULT_DDL_OPTIONS,
  DEFAULT_DML_OPTIONS,
  type DdlDbmsType,
  type DdlExportTable,
  type DdlScriptOptions,
  type DmlScriptOptions,
} from "./ddl-export-types";

// ── 트리 노드 정의 ────────────────────────────────────────────────────────────

type TreeNodeDef = {
  key: string;
  label: string;
  children?: TreeNodeDef[];
};

const DDL_TREE: TreeNodeDef[] = [
  {
    key: "createTableSection",
    label: "[CREATE TABLE] Section",
    children: [
      {
        key: "dropTable",
        label: "Drop Table",
        children: [{ key: "dropRefFk", label: "Drop Ref_fk" }],
      },
      { key: "dropFk", label: "Drop FK" },
      { key: "createTable", label: "Create Table" },
      { key: "tableStorage", label: "Table Storage" },
      { key: "pkIndex", label: "PK Index" },
      {
        key: "primaryKey",
        label: "Primary Key",
        children: [
          { key: "indexUsing", label: "Index Using" },
          { key: "pkStorage", label: "PK Storage" },
        ],
      },
      { key: "fk", label: "FK" },
      { key: "uk", label: "UK" },
      { key: "check", label: "Check" },
      { key: "comment", label: "Comment" },
    ],
  },
  {
    key: "createViewSection",
    label: "[CREATE VIEW] Section",
    children: [
      { key: "viewDrop", label: "Drop" },
      { key: "viewCreate", label: "Create" },
    ],
  },
  {
    key: "createIndexSection",
    label: "[CREATE INDEX] Section",
    children: [
      { key: "indexDrop", label: "Drop" },
      { key: "indexCreate", label: "Create" },
      { key: "indexStorage", label: "Index Storage" },
    ],
  },
  {
    key: "constraintSection",
    label: "[CONSTRAINT] Section",
    children: [
      {
        key: "constraintPk",
        label: "PK",
        children: [
          { key: "constraintPkDrop", label: "Drop" },
          { key: "constraintPkAdd", label: "Add" },
        ],
      },
      {
        key: "constraintUk",
        label: "UK",
        children: [
          { key: "constraintUkDrop", label: "Drop" },
          { key: "constraintUkAdd", label: "Add" },
        ],
      },
      {
        key: "constraintFk",
        label: "FK",
        children: [
          { key: "constraintFkDrop", label: "Drop" },
          { key: "constraintFkAdd", label: "Add" },
        ],
      },
      {
        key: "constraintCheck",
        label: "Check",
        children: [
          { key: "constraintCheckDrop", label: "Drop" },
          { key: "constraintCheckAdd", label: "Add" },
        ],
      },
    ],
  },
  { key: "dropTableSection", label: "[DROP TABLE] Section" },
  { key: "commentSection", label: "[COMMENT] Section" },
];

const DML_TREE: TreeNodeDef[] = [
  {
    key: "insertSection",
    label: "[INSERT] Section",
    children: [
      { key: "insert", label: "Insert" },
      { key: "bulkInsert", label: "Bulk Insert" },
      { key: "insertOrReplace", label: "Insert or Replace" },
      { key: "insertOrIgnore", label: "Insert or Ignore" },
    ],
  },
  {
    key: "updateSection",
    label: "[UPDATE] Section",
    children: [
      { key: "updateByPk", label: "Update by PK" },
      { key: "updateAll", label: "Update All" },
    ],
  },
  {
    key: "deleteSection",
    label: "[DELETE] Section",
    children: [
      { key: "deleteByPk", label: "Delete by PK" },
      { key: "deleteAll", label: "Delete All" },
      { key: "truncate", label: "Truncate" },
    ],
  },
  {
    key: "selectSection",
    label: "[SELECT] Section",
    children: [
      { key: "selectAll", label: "Select All" },
      { key: "selectByPk", label: "Select by PK" },
      { key: "selectColumns", label: "Select Columns" },
    ],
  },
];

// ── 트리 헬퍼 ─────────────────────────────────────────────────────────────────

type BoolRecord = Record<string, boolean>;

/** 노드 자신 포함 모든 하위 키를 수집 */
function collectAllKeys(node: TreeNodeDef): string[] {
  if (!node.children || node.children.length === 0) return [node.key];
  return [node.key, ...node.children.flatMap(collectAllKeys)];
}

function collectAllKeysFromTree(tree: TreeNodeDef[]): string[] {
  return tree.flatMap(collectAllKeys);
}

function collectChildKeys(node: TreeNodeDef): string[] {
  return node.children?.flatMap(collectAllKeys) ?? [];
}

function findTreeNode(tree: TreeNodeDef[], key: string): TreeNodeDef | null {
  for (const node of tree) {
    if (node.key === key) {
      return node;
    }

    if (node.children) {
      const childNode = findTreeNode(node.children, key);
      if (childNode) {
        return childNode;
      }
    }
  }

  return null;
}

// ── Dialog ────────────────────────────────────────────────────────────────────

type DdlExportDialogProps = {
  tables: DdlExportTable[];
  dbms: DdlDbmsType;
  errorMessage?: string | null;
  initialAppliedTableIds?: string[];
  isLoading?: boolean;
  open: boolean;
  onClose: () => void;
  onRetry?: () => void;
};

type ScriptTab = "DDL" | "DML";

const CLIPBOARD_RESTRICTED_MESSAGE =
  "현재 브라우저 환경에서는 자동 복사를 사용할 수 없습니다. 스크립트 영역을 전체 선택한 뒤 직접 복사해 주세요.";
const CLIPBOARD_PERMISSION_MESSAGE =
  "클립보드 권한이 차단되어 자동 복사를 사용할 수 없습니다. 브라우저 권한을 허용하거나 스크립트 영역을 전체 선택해 직접 복사해 주세요.";

function getClipboardCopyErrorMessage(error: unknown) {
  const errorName =
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    typeof (error as { name?: unknown }).name === "string"
      ? (error as { name: string }).name
      : "";

  if (errorName === "NotAllowedError") {
    return CLIPBOARD_PERMISSION_MESSAGE;
  }

  return CLIPBOARD_RESTRICTED_MESSAGE;
}

export function DdlExportDialog({
  tables,
  dbms,
  errorMessage = null,
  initialAppliedTableIds = [],
  isLoading = false,
  open,
  onClose,
  onRetry,
}: DdlExportDialogProps) {
  const tableSetKey = useMemo(
    () => `${tables.map((table) => table.id).join("|")}::${initialAppliedTableIds.join("|")}`,
    [initialAppliedTableIds, tables],
  );

  if (!open) return null;

  if (isLoading || errorMessage || tables.length === 0) {
    return (
      <DdlExportDialogStatus
        dbms={dbms}
        errorMessage={errorMessage}
        isEmpty={!isLoading && !errorMessage && tables.length === 0}
        isLoading={isLoading}
        onClose={onClose}
        onRetry={onRetry}
      />
    );
  }

  return (
    <DdlExportDialogContent
      key={tableSetKey}
      dbms={dbms}
      initialAppliedTableIds={initialAppliedTableIds}
      tables={tables}
      onClose={onClose}
    />
  );
}

function DdlExportDialogContent({
  tables,
  dbms,
  initialAppliedTableIds = [],
  onClose,
}: Omit<DdlExportDialogProps, "open">) {
  const [scriptTab, setScriptTab] = useState<ScriptTab>("DDL");
  const [ddlOptions, setDdlOptions] = useState<DdlScriptOptions>(DEFAULT_DDL_OPTIONS);
  const [dmlOptions, setDmlOptions] = useState<DmlScriptOptions>(DEFAULT_DML_OPTIONS);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(() => new Set(initialAppliedTableIds));
  const [leftChecked, setLeftChecked] = useState<Set<string>>(new Set());
  const [rightChecked, setRightChecked] = useState<Set<string>>(() => new Set(initialAppliedTableIds));
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const scriptOutputRef = useRef<HTMLTextAreaElement>(null);

  const leftTables = tables.filter((t) => !appliedIds.has(t.id));
  const rightTables = tables.filter((t) => appliedIds.has(t.id));
  const allLeftChecked = leftTables.length > 0 && leftTables.every((t) => leftChecked.has(t.id));
  const allRightChecked = rightTables.length > 0 && rightTables.every((t) => rightChecked.has(t.id));

  const activeOptions: BoolRecord =
    scriptTab === "DDL" ? (ddlOptions as BoolRecord) : (dmlOptions as BoolRecord);
  const activeTree = scriptTab === "DDL" ? DDL_TREE : DML_TREE;

  useEffect(() => {
    function handleEscapeClose(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      onClose();
    }

    window.addEventListener("keydown", handleEscapeClose);

    return () => {
      window.removeEventListener("keydown", handleEscapeClose);
    };
  }, [onClose]);

  // ── 옵션 토글 ──

  function handleOptionToggle(key: string) {
    const node = findTreeNode(activeTree, key);
    const childKeys = node ? collectChildKeys(node) : [];
    const keys = childKeys.length > 0 ? [key, ...childKeys] : [key];

    if (scriptTab === "DDL") {
      setDdlOptions((prev) => {
        const nextValue = !keys.every((optionKey) => prev[optionKey as keyof DdlScriptOptions]);
        const updates = Object.fromEntries(keys.map((optionKey) => [optionKey, nextValue]));
        return { ...prev, ...updates } as DdlScriptOptions;
      });
    } else {
      setDmlOptions((prev) => {
        const nextValue = !keys.every((optionKey) => prev[optionKey as keyof DmlScriptOptions]);
        const updates = Object.fromEntries(keys.map((optionKey) => [optionKey, nextValue]));
        return { ...prev, ...updates } as DmlScriptOptions;
      });
    }
  }

  function setAllOptions(value: boolean) {
    const keys = collectAllKeysFromTree(activeTree);
    const updates = Object.fromEntries(keys.map((k) => [k, value]));
    if (scriptTab === "DDL") {
      setDdlOptions((prev) => ({ ...prev, ...updates }) as DdlScriptOptions);
    } else {
      setDmlOptions((prev) => ({ ...prev, ...updates }) as DmlScriptOptions);
    }
  }

  // ── 테이블 이동 ──

  function moveRight() {
    if (leftChecked.size === 0) return;
    setAppliedIds((prev) => new Set([...prev, ...leftChecked]));
    setRightChecked((prev) => new Set([...prev, ...leftChecked]));
    setLeftChecked(new Set());
  }

  function moveLeft() {
    if (rightChecked.size === 0) return;
    setAppliedIds((prev) => {
      const next = new Set(prev);
      rightChecked.forEach((id) => next.delete(id));
      return next;
    });
    setRightChecked(new Set());
  }

  function applyAll() {
    setAppliedIds(new Set(tables.map((t) => t.id)));
    setRightChecked(new Set(tables.map((t) => t.id)));
    setLeftChecked(new Set());
  }

  function clearAll() {
    setAppliedIds(new Set());
    setRightChecked(new Set());
  }

  function toggleLeftCheck(id: string) {
    setLeftChecked((prev) => {
      const n = new Set(prev);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  }

  function toggleRightCheck(id: string) {
    setRightChecked((prev) => {
      const n = new Set(prev);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  }

  // ── 스크립트 생성 ──

  const selectedTables = useMemo(
    () => tables.filter((t) => appliedIds.has(t.id)),
    [tables, appliedIds],
  );

  const script = useMemo(() => {
    if (scriptTab === "DDL") return generateDdl(selectedTables, dbms, ddlOptions);
    return generateDml(selectedTables, dbms, dmlOptions);
  }, [selectedTables, dbms, ddlOptions, dmlOptions, scriptTab]);

  function selectScriptOutput() {
    scriptOutputRef.current?.focus();
    scriptOutputRef.current?.select();
  }

  function copyScriptWithSelectionFallback() {
    selectScriptOutput();

    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }

  async function copyScript() {
    if (!script) return;
    setCopyError(null);

    try {
      if (!navigator.clipboard?.writeText) {
        if (copyScriptWithSelectionFallback()) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
          return;
        }

        throw new Error("Clipboard API is unavailable");
      }

      await navigator.clipboard.writeText(script);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      copyScriptWithSelectionFallback();
      setCopied(false);
      setCopyError(getClipboardCopyErrorMessage(error));
    }
  }

  return (
    <div
      aria-label="스크립트 생성"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-4"
      role="dialog"
    >
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <div className="relative flex h-[708px] max-h-[calc(100dvh-2rem)] w-full max-w-[1320px] flex-col overflow-hidden rounded-lg border border-border-subtle bg-surface shadow-2xl">
        {/* 헤더 */}
        <div className="flex shrink-0 items-center justify-between border-b border-border-subtle px-4 py-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-text-primary">스크립트 생성</h2>
            <DbmsBadge dbmsType={dbms} />
          </div>
          <button
            aria-label="닫기"
            className="inline-flex size-7 items-center justify-center rounded-md text-text-secondary hover:bg-surface-muted hover:text-text-primary"
            type="button"
            onClick={onClose}
          >
            <X size={15} aria-hidden />
          </button>
        </div>

        {/* 본문 */}
        <div className="mx-3 mb-3 grid min-h-0 flex-1 overflow-hidden grid-cols-[200px_280px_44px_280px_minmax(0,492px)]">

          {/* ── 옵션 트리 패널 ── */}
          <div className="flex min-h-0 overflow-hidden flex-col border-r border-border-subtle">
            {/* DDL / DML 탭 */}
            <div className="flex shrink-0 border-b border-border-subtle">
              {(["DDL", "DML"] as ScriptTab[]).map((tab) => (
                <button
                  key={tab}
                  className={`flex-1 border-b-2 py-2 text-xs font-semibold transition-colors ${
                    scriptTab === tab
                      ? "border-accent text-accent"
                      : "border-transparent text-text-secondary hover:text-text-primary"
                  }`}
                  type="button"
                  onClick={() => setScriptTab(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* 전체 선택 / 전체 해제 */}
            <div className="flex shrink-0 gap-1 border-b border-border-subtle px-2 py-1.5">
              <button
                aria-label="옵션 모두 선택"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-border-subtle bg-surface py-1 text-[10px] font-semibold text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                type="button"
                onClick={() => setAllOptions(true)}
              >
                <SquareCheckBig size={12} aria-hidden />
                모두 선택
              </button>
              <button
                aria-label="옵션 모두 해제"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-border-subtle bg-surface py-1 text-[10px] font-semibold text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                type="button"
                onClick={() => setAllOptions(false)}
              >
                <SquareDashed size={12} aria-hidden />
                모두 해제
              </button>
            </div>

            {/* 트리 */}
            <ul className="min-h-0 flex-1 overflow-y-auto py-1">
              {activeTree.map((node) => (
                <TreeNodeRow
                  key={node.key}
                  depth={0}
                  node={node}
                  options={activeOptions}
                  onToggle={handleOptionToggle}
                />
              ))}
            </ul>
          </div>

          {/* ── 전체 객체 ── */}
          <ObjectList
            allChecked={allLeftChecked}
            checked={leftChecked}
            emptyText="모두 적용됨"
            tables={leftTables}
            title="전체 객체"
            onToggle={toggleLeftCheck}
            onToggleAll={() =>
              setLeftChecked(allLeftChecked ? new Set() : new Set(leftTables.map((t) => t.id)))
            }
          />

          {/* ── 화살표 + 전체 반영/해제 ── */}
          <div className="flex flex-col items-center justify-center gap-1 border-x border-border-subtle bg-surface-muted">
            <button
              aria-label="전체 객체 반영"
              className="inline-flex size-8 items-center justify-center rounded border border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
              disabled={leftTables.length === 0}
              title="전체 객체 반영"
              type="button"
              onClick={applyAll}
            >
              <ChevronsRight size={16} aria-hidden />
            </button>
            <button
              aria-label="선택 항목 적용"
              className="inline-flex size-8 items-center justify-center rounded border border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
              disabled={leftChecked.size === 0}
              type="button"
              onClick={moveRight}
            >
              <ChevronRight size={16} aria-hidden />
            </button>
            <button
              aria-label="선택 항목 제거"
              className="inline-flex size-8 items-center justify-center rounded border border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
              disabled={rightChecked.size === 0}
              type="button"
              onClick={moveLeft}
            >
              <ChevronLeft size={16} aria-hidden />
            </button>
            <button
              aria-label="적용 객체 전체 해제"
              className="inline-flex size-8 items-center justify-center rounded border border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
              disabled={rightTables.length === 0}
              title="적용 객체 전체 해제"
              type="button"
              onClick={clearAll}
            >
              <ChevronsLeft size={16} aria-hidden />
            </button>
          </div>

          {/* ── 적용 객체 ── */}
          <ObjectList
            allChecked={allRightChecked}
            checked={rightChecked}
            emptyText="← 테이블을 선택하세요."
            tables={rightTables}
            title="적용 객체"
            onToggle={toggleRightCheck}
            onToggleAll={() =>
              setRightChecked(allRightChecked ? new Set() : new Set(rightTables.map((t) => t.id)))
            }
          />

          {/* ── 스크립트 출력 ── */}
          <div className="flex min-h-0 overflow-hidden rounded-br-md flex-col">
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--script-preview-header-border)] bg-[var(--script-preview-header-bg)] px-3 py-2">
              <span className="text-xs font-semibold text-text-secondary">
                {scriptTab} 스크립트
              </span>
              <div className="flex items-center gap-1">
                <button
                  className={`inline-flex h-6 items-center gap-1.5 rounded px-2 text-xs font-semibold transition-colors ${
                    script
                      ? copied
                        ? "text-green-600"
                        : "text-text-secondary hover:bg-surface hover:text-text-primary"
                      : "cursor-not-allowed text-text-muted opacity-40"
                  }`}
                  disabled={!script}
                  type="button"
                  onClick={() => void copyScript()}
                >
                  {copied ? <Check size={12} aria-hidden /> : <ClipboardCopy size={12} aria-hidden />}
                  {copied ? "복사됨" : "복사"}
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded-br-md bg-[var(--script-preview-bg)]">
              {script ? (
                <textarea
                  aria-label={`${scriptTab} 스크립트 출력`}
                  className="h-full min-w-full resize-none border-0 bg-[var(--script-preview-bg)] p-4 font-mono text-[11px] leading-relaxed text-[var(--script-preview-text)] outline-none whitespace-pre"
                  ref={scriptOutputRef}
                  readOnly
                  spellCheck={false}
                  value={script}
                  wrap="off"
                  onFocus={(event) => event.currentTarget.select()}
                />
              ) : (
                <div className="flex h-full items-center justify-center p-6 text-center">
                  <p className="text-xs text-[var(--script-preview-muted)]">
                    적용 객체에 테이블을 추가하면
                    <br />
                    {scriptTab} 스크립트가 생성됩니다.
                  </p>
                </div>
              )}
            </div>
            {copyError ? (
              <p className="shrink-0 border-t border-border-subtle bg-[var(--danger-bg)] px-3 py-2 text-[11px] leading-4 text-[var(--danger-text)]">
                {copyError}
              </p>
            ) : null}
          </div>
        </div>

      </div>
    </div>
  );
}

function DdlExportDialogStatus({
  dbms,
  errorMessage,
  isEmpty,
  isLoading,
  onClose,
  onRetry,
}: {
  dbms: DdlDbmsType;
  errorMessage: string | null;
  isEmpty: boolean;
  isLoading: boolean;
  onClose: () => void;
  onRetry?: () => void;
}) {
  const title = isLoading ? "DDL 데이터를 불러오는 중" : errorMessage ? "DDL 데이터를 불러오지 못했습니다." : "생성할 테이블이 없습니다.";
  const description = isLoading
    ? "현재 업무의 테이블, 컬럼, ClickHouse ORDER BY 정보를 준비하고 있습니다."
    : errorMessage || (isEmpty ? "선택된 업무에 DDL을 생성할 테이블이 없습니다." : "");

  return (
    <div
      aria-label="스크립트 생성"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
    >
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-lg border border-border-subtle bg-surface shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-border-subtle px-4 py-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-text-primary">스크립트 생성</h2>
            <DbmsBadge dbmsType={dbms} />
          </div>
          <button
            aria-label="닫기"
            className="inline-flex size-7 items-center justify-center rounded-md text-text-secondary hover:bg-surface-muted hover:text-text-primary"
            type="button"
            onClick={onClose}
          >
            <X size={15} aria-hidden />
          </button>
        </div>
        <div className="px-4 py-6">
          <p className="text-sm font-bold text-text-primary">{title}</p>
          <p className="mt-2 text-sm leading-6 text-text-secondary">{description}</p>
          {isLoading ? (
            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-surface-muted">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-accent" />
            </div>
          ) : null}
          {errorMessage && onRetry ? (
            <button
              className="mt-5 inline-flex h-9 items-center justify-center rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700"
              type="button"
              onClick={onRetry}
            >
              다시 불러오기
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ── 트리 노드 행 ──────────────────────────────────────────────────────────────

function TreeNodeRow({
  node,
  depth,
  options,
  onToggle,
}: {
  node: TreeNodeDef;
  depth: number;
  options: BoolRecord;
  onToggle: (key: string) => void;
}) {
  const isChecked = options[node.key] ?? false;
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const [expanded, setExpanded] = useState(true);

  return (
    <>
      <li>
        <div
          className={`flex items-center gap-1 py-[3px] hover:bg-surface-muted ${
            isChecked ? "bg-accent/5" : ""
          }`}
          style={{ paddingLeft: `${8 + depth * 16}px` }}
        >
          <button
            aria-label={expanded ? "접기" : "펼치기"}
            className={`inline-flex size-5 shrink-0 rounded items-center justify-center text-text-muted transition-colors ${
              hasChildren
                ? expanded
                  ? "text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                  : "hover:bg-surface-muted hover:text-text-primary"
                : "invisible"
            }`}
            tabIndex={-1}
            type="button"
            onClick={() => hasChildren && setExpanded((v) => !v)}
          >
            {expanded ? <ChevronDown size={13} aria-hidden /> : <ChevronRight size={13} aria-hidden />}
          </button>

          <label className="flex flex-1 cursor-pointer items-center gap-2">
            <ScriptCheckbox
              ariaLabel={`${node.label} 옵션 선택`}
              checked={isChecked}
              onChange={() => onToggle(node.key)}
            />
            <span
              className={`truncate text-[11px] leading-4 ${
                isChecked ? "font-medium text-text-primary" : "text-text-secondary"
              }`}
            >
              {node.label}
            </span>
          </label>
        </div>
      </li>

      {hasChildren ? (
        <li aria-hidden={!expanded} className="list-none" inert={!expanded}>
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              expanded ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0"
            }`}
          >
            <ul className="min-h-0 overflow-hidden">
              {node.children!.map((child) => (
                <TreeNodeRow
                  key={child.key}
                  depth={depth + 1}
                  node={child}
                  options={options}
                  onToggle={onToggle}
                />
              ))}
            </ul>
          </div>
        </li>
      ) : null}
    </>
  );
}

// ── 객체 리스트 ───────────────────────────────────────────────────────────────

function ObjectList({
  title,
  tables,
  checked,
  allChecked,
  emptyText,
  onToggle,
  onToggleAll,
}: {
  title: string;
  tables: DdlExportTable[];
  checked: Set<string>;
  allChecked: boolean;
  emptyText: string;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
}) {
  return (
    <div className="flex min-h-0 overflow-hidden flex-col border-r border-border-subtle">
      <div className="shrink-0 border-b border-border-subtle bg-surface-muted px-3 py-2">
        <span className="text-xs font-semibold text-text-secondary">
          {title}
          <span className="ml-1.5 font-normal text-text-muted">({tables.length})</span>
        </span>
      </div>

      <label className="flex shrink-0 cursor-pointer items-center gap-2 border-b border-border-subtle px-2 py-1">
        <ScriptCheckbox
          ariaLabel={`${title} 전체 선택`}
          checked={allChecked}
          onChange={onToggleAll}
        />
        <span className="min-w-0 flex-1 text-[10px] text-text-muted">논리명</span>
        <span className="min-w-0 flex-1 text-[10px] text-text-muted">물리명</span>
      </label>

      <ul className="min-h-0 flex-1 overflow-y-auto">
        {tables.length === 0 ? (
          <li className="px-3 py-6 text-center text-xs text-text-muted">{emptyText}</li>
        ) : (
          tables.map((table) => {
            const isChecked = checked.has(table.id);
            return (
              <li key={table.id}>
                <label
                  className={`flex cursor-pointer items-center gap-2 px-2 py-1.5 hover:bg-surface-muted ${
                    isChecked ? "bg-accent/5 shadow-[inset_2px_0_0_var(--accent)]" : ""
                  }`}
                >
                  <ScriptCheckbox
                    ariaLabel={`${table.displayName ?? table.name} 선택`}
                    checked={isChecked}
                    onChange={() => onToggle(table.id)}
                  />
                  <span className="min-w-0 flex-1 truncate text-xs text-text-primary">
                    {table.displayName ?? table.name}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs text-text-muted">{table.name}</span>
                </label>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}

function ScriptCheckbox({
  ariaLabel,
  checked,
  onChange,
}: {
  ariaLabel: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <span className="relative inline-flex size-4 shrink-0 items-center justify-center">
      <input
        aria-label={ariaLabel}
        checked={checked}
        className="peer sr-only"
        type="checkbox"
        onChange={onChange}
      />
      <span
        aria-hidden
        className="inline-flex size-4 items-center justify-center rounded border border-border-subtle bg-surface text-white transition-colors peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-1 peer-hover:border-accent"
      >
        {checked ? <Check size={11} strokeWidth={3} aria-hidden /> : null}
      </span>
    </span>
  );
}
