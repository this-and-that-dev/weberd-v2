export function isEditableShortcutTarget(target: EventTarget | { tagName?: string; isContentEditable?: boolean } | null): boolean;

export function shouldDeleteSelectedTableFromKeyboard(event: {
  altKey?: boolean;
  ctrlKey?: boolean;
  isComposing?: boolean;
  key?: string;
  metaKey?: boolean;
  repeat?: boolean;
  target?: EventTarget | { tagName?: string; isContentEditable?: boolean } | null;
}): boolean;

export function shouldDeleteSelectedRelationshipFromKeyboard(event: {
  altKey?: boolean;
  ctrlKey?: boolean;
  isComposing?: boolean;
  key?: string;
  metaKey?: boolean;
  repeat?: boolean;
  target?: EventTarget | { closest?: (selector: string) => Element | null; tagName?: string; isContentEditable?: boolean } | null;
}): boolean;

export function getSelectedTableIdForKeyboardDelete(input: {
  selectedTableId?: string | null;
  focusedTableIds?: Iterable<string> | null;
}): string | null;

export function getSelectedTableIdsForKeyboardDelete(input: {
  selectedTableId?: string | null;
  focusedTableIds?: Iterable<string> | null;
}): string[];
