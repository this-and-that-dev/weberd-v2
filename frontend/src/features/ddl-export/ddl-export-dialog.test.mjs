import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const dialogSource = readFileSync(new URL("./ddl-export-dialog.tsx", import.meta.url), "utf8");

test("script generation dialog uses icon buttons for apply all and clear all", () => {
  assert.equal(dialogSource.includes("ChevronsRight"), true);
  assert.equal(dialogSource.includes("ChevronsLeft"), true);
  assert.equal(dialogSource.includes('aria-label="전체 객체 반영"'), true);
  assert.equal(dialogSource.includes('aria-label="적용 객체 전체 해제"'), true);
  assert.equal(dialogSource.includes('title="전체 객체 반영"'), true);
  assert.equal(dialogSource.includes('title="적용 객체 전체 해제"'), true);
  assert.equal(dialogSource.includes(">전체 반영<"), false);
  assert.equal(dialogSource.includes(">전체 해제<"), false);
});

test("script generation dialog closes with Escape", () => {
  assert.equal(dialogSource.includes('event.key !== "Escape"'), true);
  assert.equal(dialogSource.includes("window.addEventListener(\"keydown\", handleEscapeClose)"), true);
  assert.equal(dialogSource.includes("window.removeEventListener(\"keydown\", handleEscapeClose)"), true);
  assert.equal(dialogSource.includes("onClose();"), true);
});

test("script generation dialog uses compact spacing for icon-only transfer controls", () => {
  assert.equal(dialogSource.includes("grid-cols-[200px_280px_44px_280px_minmax(0,492px)]"), true);
  assert.equal(dialogSource.includes("mx-3 mb-3"), true);
  assert.equal(dialogSource.includes("justify-center gap-1 border-x border-border-subtle bg-surface-muted"), true);
  assert.equal(dialogSource.includes("bg-surface-muted px-1"), false);
});

test("script generation dialog gives the script output a little more horizontal room", () => {
  assert.equal(dialogSource.includes("max-w-[1320px]"), true);
  assert.equal(dialogSource.includes("grid-cols-[200px_280px_44px_280px_minmax(0,492px)]"), true);
  assert.equal(dialogSource.includes("max-w-[1240px]"), false);
  assert.equal(dialogSource.includes("minmax(0,436px)"), false);
});

test("script generation dialog removes the bottom close footer and expands height", () => {
  assert.equal(dialogSource.includes("h-[708px]"), true);
  assert.equal(dialogSource.includes("{/* 푸터 */}"), false);
  assert.equal(dialogSource.includes("border-t border-border-subtle bg-surface-muted px-4 py-2.5"), false);
  assert.equal(dialogSource.includes(">닫기<"), false);
});

test("object lists omit the unnecessary row number column", () => {
  assert.equal(dialogSource.includes(">No<"), false);
  assert.equal(dialogSource.includes("{i + 1}"), false);
});

test("object list keeps breathing room between checkboxes and logical names", () => {
  assert.equal(dialogSource.includes("flex shrink-0 items-center gap-2 border-b border-border-subtle px-2 py-1"), false);
  assert.equal(dialogSource.includes('<label className="flex shrink-0 cursor-pointer items-center gap-2 border-b border-border-subtle px-2 py-1">'), true);
  assert.equal(dialogSource.includes("flex cursor-pointer items-center gap-2 px-2 py-1.5"), true);
});

test("script generation dialog uses a custom checkbox control", () => {
  assert.equal(dialogSource.includes("function ScriptCheckbox"), true);
  assert.equal(dialogSource.includes("<ScriptCheckbox"), true);
  assert.equal(dialogSource.includes("sr-only"), true);
  assert.equal(dialogSource.includes("Check size={11}"), true);
  assert.equal(dialogSource.includes("accent-accent"), false);
});

test("option bulk actions use clearer icon labels", () => {
  assert.equal(dialogSource.includes("SquareCheckBig"), true);
  assert.equal(dialogSource.includes("SquareDashed"), true);
  assert.equal(dialogSource.includes('aria-label="옵션 모두 선택"'), true);
  assert.equal(dialogSource.includes('aria-label="옵션 모두 해제"'), true);
  assert.equal(dialogSource.includes("모두 선택"), true);
  assert.equal(dialogSource.includes("모두 해제"), true);
  assert.equal(dialogSource.includes(">전체 선택<"), false);
});

test("option tree expand controls use visible chevron icon buttons", () => {
  assert.equal(dialogSource.includes("ChevronDown"), true);
  assert.equal(dialogSource.includes("ChevronRight"), true);
  assert.equal(dialogSource.includes("size-5 shrink-0 rounded items-center justify-center text-text-muted"), true);
  assert.equal(dialogSource.includes("hover:bg-surface-muted hover:text-text-primary"), true);
  assert.equal(dialogSource.includes("bg-accent-muted text-accent"), false);
  assert.equal(dialogSource.includes("size-5 shrink-0 rounded border border-border-subtle"), false);
  assert.equal(dialogSource.includes("<ChevronDown size={13}"), true);
  assert.equal(dialogSource.includes("<ChevronRight size={13}"), true);
  assert.equal(dialogSource.includes("⊟"), false);
  assert.equal(dialogSource.includes("⊞"), false);
});

test("script preview follows rows placed in the applied object list", () => {
  assert.equal(dialogSource.includes("setRightChecked((prev) => new Set([...prev, ...leftChecked]))"), true);
  assert.equal(dialogSource.includes("setRightChecked(new Set(tables.map((t) => t.id)))"), true);
  assert.equal(dialogSource.includes("tables.filter((t) => appliedIds.has(t.id))"), true);
  assert.equal(dialogSource.includes("[tables, appliedIds]"), true);
  assert.equal(dialogSource.includes("tables.filter((t) => rightChecked.has(t.id))"), false);
});

test("script output panel softens the bottom-right corner", () => {
  assert.equal(dialogSource.includes("flex min-h-0 overflow-hidden rounded-br-md flex-col"), true);
  assert.equal(dialogSource.includes("min-h-0 flex-1 overflow-auto rounded-br-md"), true);
  assert.equal(dialogSource.includes("bg-[var(--script-preview-bg)]"), true);
});

test("script output panel follows the app theme without a local theme toggle", () => {
  assert.equal(dialogSource.includes("ScriptPreviewTheme"), false);
  assert.equal(dialogSource.includes("scriptPreviewTheme"), false);
  assert.equal(dialogSource.includes("setScriptPreviewTheme"), false);
  assert.equal(dialogSource.includes("밝은 배경으로 보기"), false);
  assert.equal(dialogSource.includes("어두운 배경으로 보기"), false);
  assert.equal(dialogSource.includes("bg-[var(--script-preview-bg)]"), true);
  assert.equal(dialogSource.includes("text-[var(--script-preview-text)]"), true);
  assert.equal(dialogSource.includes("text-[var(--script-preview-muted)]"), true);
});

test("script output is a read-only text area so select-all targets only the script", () => {
  assert.equal(dialogSource.includes("<textarea"), true);
  assert.equal(dialogSource.includes("readOnly"), true);
  assert.equal(dialogSource.includes('aria-label={`${scriptTab} 스크립트 출력`}'), true);
  assert.equal(dialogSource.includes('wrap="off"'), true);
  assert.equal(dialogSource.includes("value={script}"), true);
  assert.equal(dialogSource.includes("event.currentTarget.select()"), true);
});

test("copy failures show consistent permission or restricted environment guidance", () => {
  assert.equal(dialogSource.includes("CLIPBOARD_RESTRICTED_MESSAGE"), true);
  assert.equal(dialogSource.includes("CLIPBOARD_PERMISSION_MESSAGE"), true);
  assert.equal(dialogSource.includes("getClipboardCopyErrorMessage"), true);
  assert.equal(dialogSource.includes('errorName === "NotAllowedError"'), true);
  assert.equal(dialogSource.includes("navigator.clipboard?.writeText"), true);
  assert.equal(dialogSource.includes("setCopyError(getClipboardCopyErrorMessage(error))"), true);
});

test("copy failures focus and select the script output for manual Chrome fallback", () => {
  assert.equal(dialogSource.includes("useRef"), true);
  assert.equal(dialogSource.includes("scriptOutputRef"), true);
  assert.equal(dialogSource.includes("selectScriptOutput"), true);
  assert.equal(dialogSource.includes("scriptOutputRef.current?.focus()"), true);
  assert.equal(dialogSource.includes("scriptOutputRef.current?.select()"), true);
  assert.equal(dialogSource.includes("document.execCommand(\"copy\")"), true);
  assert.equal(dialogSource.includes("ref={scriptOutputRef}"), true);
});

test("script generation dialog constrains its height so only inner panels scroll", () => {
  assert.equal(dialogSource.includes("max-h-[calc(100dvh-2rem)]"), true);
  assert.equal(dialogSource.includes("overflow-hidden"), true);
  assert.equal(dialogSource.includes("h-[708px]"), true);
  assert.equal(dialogSource.includes("fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-4"), true);
});

test("option tree parent checkboxes toggle their child script options", () => {
  assert.equal(dialogSource.includes("findTreeNode(activeTree, key)"), true);
  assert.equal(dialogSource.includes("collectChildKeys(node)"), true);
  assert.equal(dialogSource.includes("const keys = childKeys.length > 0 ? [key, ...childKeys] : [key]"), true);
  assert.equal(dialogSource.includes("const nextValue = !keys.every((optionKey) => prev[optionKey as keyof DdlScriptOptions])"), true);
  assert.equal(dialogSource.includes("const nextValue = !keys.every((optionKey) => prev[optionKey as keyof DmlScriptOptions])"), true);
  assert.equal(dialogSource.includes("Object.fromEntries(keys.map((optionKey) => [optionKey, nextValue]))"), true);
});

test("object transfer state resets when the dialog opens for a different table set", () => {
  assert.equal(dialogSource.includes("const tableSetKey = useMemo"), true);
  assert.equal(dialogSource.includes("if (!open) return null;"), true);
  assert.equal(dialogSource.includes("<DdlExportDialogContent"), true);
  assert.equal(dialogSource.includes("key={tableSetKey}"), true);
  assert.equal(dialogSource.includes('Omit<DdlExportDialogProps, "open">'), true);
  assert.equal(dialogSource.includes("const [appliedIds, setAppliedIds] = useState<Set<string>>(() => new Set(initialAppliedTableIds))"), true);
});

test("dialog can open with selected tables already applied", () => {
  assert.equal(dialogSource.includes("initialAppliedTableIds?: string[]"), true);
  assert.equal(dialogSource.includes("initialAppliedTableIds={initialAppliedTableIds}"), true);
  assert.equal(dialogSource.includes("useState<Set<string>>(() => new Set(initialAppliedTableIds))"), true);
  assert.equal(dialogSource.includes("useState<Set<string>>(() => new Set(initialAppliedTableIds))"), true);
});
