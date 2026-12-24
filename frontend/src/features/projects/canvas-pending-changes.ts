/**
 * 캔버스 수동 저장을 위해 모든 미저장 변경사항(배치·크기·생성·복제·삭제·경로·텍스트)을 관리하는 순수 유틸리티 모듈.
 * 사용자가 캔버스에서 어떤 조작을 하더라도 즉시 서버 저장이 발생하지 않게 하고,
 * 상단 저장 버튼을 눌렀을 때만 누적된 변경을 일관된 순서로 서버에 반영하기 위해 분리했다.
 */

import type { RelationshipRouteWaypoints } from "./canvas/orthogonal-relationship-route.ts";

export const TEMP_TABLE_ID_PREFIX = "temp-table:";
export const TEMP_TEXT_NOTE_ID_PREFIX = "temp-note:";
export const TEMP_RELATIONSHIP_ID_PREFIX = "temp-rel:";

export function isTempTableId(tableId: string): boolean {
  return tableId.startsWith(TEMP_TABLE_ID_PREFIX);
}

export function isTempTextNoteId(textNoteId: string): boolean {
  return textNoteId.startsWith(TEMP_TEXT_NOTE_ID_PREFIX);
}

export function isTempRelationshipId(relationshipId: string): boolean {
  return relationshipId.startsWith(TEMP_RELATIONSHIP_ID_PREFIX);
}

export type PendingTableLayoutChange = {
  positionX: number;
  positionY: number;
  width: number;
  height: number;
};

export type PendingCreatedTableColumn = {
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

export type PendingCreatedTable = {
  tempId: string;
  name: string;
  displayName: string | null;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  /** 복제(Ctrl/Cmd+V)로 생성된 경우 원본 테이블 ID */
  sourceTableId?: string;
  columns: PendingCreatedTableColumn[];
};

export type PendingTextNoteLayoutChange = {
  positionX: number;
  positionY: number;
  width: number;
  height: number;
};

export type PendingTextNoteChange = {
  positionX?: number;
  positionY?: number;
  width?: number;
  height?: number;
  content?: string;
  fontSize?: number;
};

export type PendingCreatedTextNote = {
  tempId: string;
  content: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  fontSize: number;
};

export type PendingRelationshipRouteChange = {
  x: number;
  y: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  targetCornerY: number;
  waypoints?: RelationshipRouteWaypoints | null;
};

export type PendingCreatedRelationship = {
  tempId: string;
  relationshipType: "ONE_TO_ONE" | "MANY_TO_ONE" | "MANY_TO_MANY";
  foreignKeyTableId: string;
  foreignKeyColumnId: string;
  referencedTableId: string;
  referencedColumnId: string;
  /** 서버 createRelationshipAction에 그대로 전달할 폼 필드 스냅샷 */
  payload: Record<string, string>;
  foreignKeyTable: { id: string; name: string; displayName: string | null };
  foreignKeyColumn: { id: string; name: string };
  referencedTable: { id: string; name: string; displayName: string | null };
  referencedColumn: { id: string; name: string };
};

export type PendingCanvasChanges = {
  diagramId: string;
  folderId: string;
  tables: Record<string, PendingTableLayoutChange>;
  createdTables: PendingCreatedTable[];
  deletedTableIds: string[];
  textNotes: Record<string, PendingTextNoteChange>;
  createdTextNotes: PendingCreatedTextNote[];
  deletedTextNoteIds: string[];
  relationships: Record<string, PendingRelationshipRouteChange>;
  createdRelationships: PendingCreatedRelationship[];
  deletedRelationshipIds: string[];
};

export type TableLayoutBaseline = {
  id: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
};

export type TextNoteBaseline = {
  id: string;
  content: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  fontSize: number;
};

export type RelationshipRouteBaseline = {
  id: string;
  foreignKeyTableId?: string;
  referencedTableId?: string;
  routeBendOffsetX?: number;
  routeBendOffsetY?: number;
  routeSourceOffsetY?: number;
  routeTargetOffsetX?: number;
  routeTargetOffsetY?: number;
  routeTargetCornerOffsetY?: number;
  routeWaypoints?: RelationshipRouteWaypoints | null;
};

export function createEmptyPendingCanvasChanges(diagramId: string, folderId: string): PendingCanvasChanges {
  return {
    diagramId,
    folderId,
    tables: {},
    createdTables: [],
    deletedTableIds: [],
    textNotes: {},
    createdTextNotes: [],
    deletedTextNoteIds: [],
    relationships: {},
    createdRelationships: [],
    deletedRelationshipIds: [],
  };
}

function getScopedChanges(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
): PendingCanvasChanges {
  if (current && current.diagramId === diagramId && current.folderId === folderId) {
    return current;
  }

  return createEmptyPendingCanvasChanges(diagramId, folderId);
}

export function normalizeTableLayoutChange(layout: PendingTableLayoutChange): PendingTableLayoutChange {
  return {
    positionX: Math.max(24, Math.round(layout.positionX)),
    positionY: Math.max(24, Math.round(layout.positionY)),
    width: Math.round(layout.width),
    height: Math.round(layout.height),
  };
}

export function normalizeTextNoteLayoutChange(layout: PendingTextNoteLayoutChange): PendingTextNoteLayoutChange {
  return {
    positionX: Math.max(24, Math.round(layout.positionX)),
    positionY: Math.max(24, Math.round(layout.positionY)),
    width: Math.round(layout.width),
    height: Math.round(layout.height),
  };
}

export function normalizeRelationshipRouteChange(offset: PendingRelationshipRouteChange): PendingRelationshipRouteChange {
  return {
    x: Math.round(offset.x),
    y: Math.round(offset.y),
    sourceY: Math.round(offset.sourceY),
    targetX: Math.round(offset.targetX),
    targetY: Math.round(offset.targetY),
    targetCornerY: Math.round(offset.targetCornerY),
    ...(offset.waypoints !== undefined ? { waypoints: offset.waypoints } : {}),
  };
}

export function countPendingCanvasChanges(changes: PendingCanvasChanges | null): number {
  if (!changes) {
    return 0;
  }

  return (
    Object.keys(changes.tables).length +
    changes.createdTables.length +
    changes.deletedTableIds.length +
    Object.keys(changes.textNotes).length +
    changes.createdTextNotes.length +
    changes.deletedTextNoteIds.length +
    Object.keys(changes.relationships).length +
    changes.createdRelationships.length +
    changes.deletedRelationshipIds.length
  );
}

export function hasPendingCanvasChanges(changes: PendingCanvasChanges | null): boolean {
  return countPendingCanvasChanges(changes) > 0;
}

export function hasPendingStructuralCanvasChanges(changes: PendingCanvasChanges | null): boolean {
  if (!changes) {
    return false;
  }

  return (
    changes.createdTables.length > 0 ||
    changes.deletedTableIds.length > 0 ||
    changes.createdTextNotes.length > 0 ||
    changes.deletedTextNoteIds.length > 0 ||
    changes.createdRelationships.length > 0 ||
    changes.deletedRelationshipIds.length > 0
  );
}

/**
 * 테이블 위치/크기 변경사항을 미저장 버퍼에 반영한다.
 * 임시 생성 테이블은 createdTables 내부 좌표를 직접 갱신하고,
 * 기존 테이블이 원래 서버 상태와 동일해지면 미저장 목록에서 제거한다.
 */
export function mergePendingTableLayouts(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  updates: Array<{ tableId: string } & PendingTableLayoutChange>,
  baselineTables: TableLayoutBaseline[],
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);

  if (updates.length === 0) {
    return base;
  }

  const baselineMap = new Map(baselineTables.map((table) => [table.id, table]));
  const nextTables = { ...base.tables };
  let nextCreatedTables = base.createdTables;

  for (const update of updates) {
    const normalized = normalizeTableLayoutChange(update);

    if (isTempTableId(update.tableId)) {
      nextCreatedTables = nextCreatedTables.map((created) =>
        created.tempId === update.tableId
          ? {
              ...created,
              positionX: normalized.positionX,
              positionY: normalized.positionY,
              width: normalized.width,
              height: normalized.height,
            }
          : created,
      );
      continue;
    }

    if (base.deletedTableIds.includes(update.tableId)) {
      continue;
    }

    const baseline = baselineMap.get(update.tableId);

    if (
      baseline &&
      Math.max(24, Math.round(baseline.positionX)) === normalized.positionX &&
      Math.max(24, Math.round(baseline.positionY)) === normalized.positionY &&
      Math.round(baseline.width) === normalized.width &&
      Math.round(baseline.height) === normalized.height
    ) {
      delete nextTables[update.tableId];
      continue;
    }

    nextTables[update.tableId] = normalized;
  }

  return {
    ...base,
    tables: nextTables,
    createdTables: nextCreatedTables,
  };
}

export function stagePendingTableCreation(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  createdTable: PendingCreatedTable,
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);
  return {
    ...base,
    createdTables: [
      ...base.createdTables,
      {
        ...createdTable,
        positionX: Math.max(24, Math.round(createdTable.positionX)),
        positionY: Math.max(24, Math.round(createdTable.positionY)),
        width: Math.round(createdTable.width),
        height: Math.round(createdTable.height),
      },
    ],
  };
}

/**
 * 테이블 삭제를 미저장 버퍼에 기록한다.
 * 임시 생성 테이블은 버퍼에서 즉시 제거하고, 기존 테이블은 deletedTableIds에 누적한다.
 * 삭제된 테이블에 연결된 미저장 위치/관계선 변경도 함께 정리해 저장 시 충돌을 방지한다.
 */
export function stagePendingTableDeletions(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  tableIds: string[],
  baselineRelationships: RelationshipRouteBaseline[],
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);
  if (tableIds.length === 0) {
    return base;
  }

  const deletedSet = new Set(tableIds);
  const nextTables = { ...base.tables };
  for (const tableId of tableIds) {
    delete nextTables[tableId];
  }

  const nextCreatedTables = base.createdTables.filter((table) => !deletedSet.has(table.tempId));
  const nextDeletedTableIds = Array.from(
    new Set([
      ...base.deletedTableIds,
      ...tableIds.filter((tableId) => !isTempTableId(tableId)),
    ]),
  );

  // 삭제되는 테이블에 연결된 임시 관계선 및 경로 오프셋을 함께 정리한다.
  const nextCreatedRelationships = base.createdRelationships.filter(
    (rel) => !deletedSet.has(rel.foreignKeyTableId) && !deletedSet.has(rel.referencedTableId),
  );
  const affectedBaselineRelationshipIds = new Set(
    baselineRelationships
      .filter(
        (rel) =>
          (rel.foreignKeyTableId && deletedSet.has(rel.foreignKeyTableId)) ||
          (rel.referencedTableId && deletedSet.has(rel.referencedTableId)),
      )
      .map((rel) => rel.id),
  );
  const nextRelationships = { ...base.relationships };
  for (const relId of affectedBaselineRelationshipIds) {
    delete nextRelationships[relId];
  }

  return {
    ...base,
    tables: nextTables,
    createdTables: nextCreatedTables,
    deletedTableIds: nextDeletedTableIds,
    relationships: nextRelationships,
    createdRelationships: nextCreatedRelationships,
  };
}

export function stagePendingTextNoteCreation(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  note: PendingCreatedTextNote,
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);
  return {
    ...base,
    createdTextNotes: [
      ...base.createdTextNotes,
      {
        ...note,
        positionX: Math.max(24, Math.round(note.positionX)),
        positionY: Math.max(24, Math.round(note.positionY)),
        width: Math.round(note.width),
        height: Math.round(note.height),
      },
    ],
  };
}

function isTextNoteChangeMatchingBaseline(
  change: PendingTextNoteChange,
  baseline: TextNoteBaseline | undefined,
): boolean {
  if (!baseline) {
    return false;
  }

  const posX = change.positionX ?? Math.max(24, Math.round(baseline.positionX));
  const posY = change.positionY ?? Math.max(24, Math.round(baseline.positionY));
  const width = change.width ?? Math.round(baseline.width);
  const height = change.height ?? Math.round(baseline.height);
  const content = change.content ?? baseline.content;
  const fontSize = change.fontSize ?? baseline.fontSize;

  return (
    posX === Math.max(24, Math.round(baseline.positionX)) &&
    posY === Math.max(24, Math.round(baseline.positionY)) &&
    width === Math.round(baseline.width) &&
    height === Math.round(baseline.height) &&
    content === baseline.content &&
    fontSize === baseline.fontSize
  );
}

/**
 * 텍스트 오브젝트 위치/크기 변경사항을 미저장 버퍼에 반영한다.
 */
export function mergePendingTextNoteLayout(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  textNoteId: string,
  nextLayout: PendingTextNoteLayoutChange,
  baselineNotes: TextNoteBaseline[],
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);
  const normalized = normalizeTextNoteLayoutChange(nextLayout);

  if (isTempTextNoteId(textNoteId)) {
    return {
      ...base,
      createdTextNotes: base.createdTextNotes.map((note) =>
        note.tempId === textNoteId ? { ...note, ...normalized } : note,
      ),
    };
  }

  if (base.deletedTextNoteIds.includes(textNoteId)) {
    return base;
  }

  const baseline = baselineNotes.find((note) => note.id === textNoteId);
  const nextTextNotes = { ...base.textNotes };
  const mergedChange: PendingTextNoteChange = {
    ...nextTextNotes[textNoteId],
    ...normalized,
  };

  if (isTextNoteChangeMatchingBaseline(mergedChange, baseline)) {
    delete nextTextNotes[textNoteId];
  } else {
    nextTextNotes[textNoteId] = mergedChange;
  }

  return {
    ...base,
    textNotes: nextTextNotes,
  };
}

/**
 * 텍스트 오브젝트 내용/폰트 크기 변경사항을 미저장 버퍼에 반영한다.
 */
export function mergePendingTextNoteContent(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  textNoteId: string,
  content: string,
  fontSize: number,
  baselineNotes: TextNoteBaseline[],
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);

  if (isTempTextNoteId(textNoteId)) {
    return {
      ...base,
      createdTextNotes: base.createdTextNotes.map((note) =>
        note.tempId === textNoteId ? { ...note, content, fontSize } : note,
      ),
    };
  }

  if (base.deletedTextNoteIds.includes(textNoteId)) {
    return base;
  }

  const baseline = baselineNotes.find((note) => note.id === textNoteId);
  const nextTextNotes = { ...base.textNotes };
  const mergedChange: PendingTextNoteChange = {
    ...nextTextNotes[textNoteId],
    content,
    fontSize,
  };

  if (isTextNoteChangeMatchingBaseline(mergedChange, baseline)) {
    delete nextTextNotes[textNoteId];
  } else {
    nextTextNotes[textNoteId] = mergedChange;
  }

  return {
    ...base,
    textNotes: nextTextNotes,
  };
}

export function stagePendingTextNoteDeletion(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  textNoteId: string,
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);

  if (isTempTextNoteId(textNoteId)) {
    return {
      ...base,
      createdTextNotes: base.createdTextNotes.filter((note) => note.tempId !== textNoteId),
    };
  }

  const nextTextNotes = { ...base.textNotes };
  delete nextTextNotes[textNoteId];

  return {
    ...base,
    textNotes: nextTextNotes,
    deletedTextNoteIds: Array.from(new Set([...base.deletedTextNoteIds, textNoteId])),
  };
}

export function stagePendingRelationshipCreation(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  createdRelationship: PendingCreatedRelationship,
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);
  return {
    ...base,
    createdRelationships: [...base.createdRelationships, createdRelationship],
  };
}

export function stagePendingRelationshipDeletion(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  relationshipId: string,
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);

  if (isTempRelationshipId(relationshipId)) {
    return {
      ...base,
      createdRelationships: base.createdRelationships.filter((rel) => rel.tempId !== relationshipId),
    };
  }

  const nextRelationships = { ...base.relationships };
  delete nextRelationships[relationshipId];

  return {
    ...base,
    relationships: nextRelationships,
    deletedRelationshipIds: Array.from(new Set([...base.deletedRelationshipIds, relationshipId])),
  };
}

/**
 * 관계선 꺾은선 경로 오프셋 변경사항을 미저장 버퍼에 반영한다.
 */
export function mergePendingRelationshipRoute(
  current: PendingCanvasChanges | null,
  diagramId: string,
  folderId: string,
  relationshipId: string,
  nextOffset: PendingRelationshipRouteChange,
  baselineRelationships: RelationshipRouteBaseline[],
): PendingCanvasChanges {
  const base = getScopedChanges(current, diagramId, folderId);
  const normalized = normalizeRelationshipRouteChange(nextOffset);

  if (isTempRelationshipId(relationshipId) || base.deletedRelationshipIds.includes(relationshipId)) {
    return base;
  }

  const baseline = baselineRelationships.find((relationship) => relationship.id === relationshipId);
  const nextRelationships = { ...base.relationships };

  if (
    baseline &&
    Math.round(baseline.routeBendOffsetX ?? 0) === normalized.x &&
    Math.round(baseline.routeBendOffsetY ?? 0) === normalized.y &&
    Math.round(baseline.routeSourceOffsetY ?? 0) === normalized.sourceY &&
    Math.round(baseline.routeTargetOffsetX ?? 0) === normalized.targetX &&
    Math.round(baseline.routeTargetOffsetY ?? 0) === normalized.targetY &&
    Math.round(baseline.routeTargetCornerOffsetY ?? 0) === normalized.targetCornerY &&
    JSON.stringify(baseline.routeWaypoints ?? null) === JSON.stringify(normalized.waypoints ?? null)
  ) {
    delete nextRelationships[relationshipId];
  } else {
    nextRelationships[relationshipId] = normalized;
  }

  return {
    ...base,
    relationships: nextRelationships,
  };
}

/**
 * 저장이 완료된 변경 스냅샷을 기준으로 남은 미저장 버퍼를 정리한다.
 * 저장 요청 도중 사용자가 같은 대상을 추가로 움직였다면 그 최신 변경은 유지해 유실을 막는다.
 */
export function subtractSavedCanvasChanges(
  current: PendingCanvasChanges | null,
  saved: PendingCanvasChanges,
): PendingCanvasChanges | null {
  if (!current || current.diagramId !== saved.diagramId || current.folderId !== saved.folderId) {
    return current;
  }

  const nextTables: Record<string, PendingTableLayoutChange> = {};
  for (const [tableId, layout] of Object.entries(current.tables)) {
    const savedLayout = saved.tables[tableId];
    if (
      !savedLayout ||
      savedLayout.positionX !== layout.positionX ||
      savedLayout.positionY !== layout.positionY ||
      savedLayout.width !== layout.width ||
      savedLayout.height !== layout.height
    ) {
      nextTables[tableId] = layout;
    }
  }

  const savedCreatedTableIds = new Set(saved.createdTables.map((table) => table.tempId));
  const nextCreatedTables = current.createdTables.filter((table) => !savedCreatedTableIds.has(table.tempId));

  const savedDeletedTableIds = new Set(saved.deletedTableIds);
  const nextDeletedTableIds = current.deletedTableIds.filter((id) => !savedDeletedTableIds.has(id));

  const nextTextNotes: Record<string, PendingTextNoteChange> = {};
  for (const [noteId, change] of Object.entries(current.textNotes)) {
    const savedChange = saved.textNotes[noteId];
    if (
      !savedChange ||
      savedChange.positionX !== change.positionX ||
      savedChange.positionY !== change.positionY ||
      savedChange.width !== change.width ||
      savedChange.height !== change.height ||
      savedChange.content !== change.content ||
      savedChange.fontSize !== change.fontSize
    ) {
      nextTextNotes[noteId] = change;
    }
  }

  const savedCreatedNoteIds = new Set(saved.createdTextNotes.map((note) => note.tempId));
  const nextCreatedTextNotes = current.createdTextNotes.filter((note) => !savedCreatedNoteIds.has(note.tempId));

  const savedDeletedNoteIds = new Set(saved.deletedTextNoteIds);
  const nextDeletedTextNoteIds = current.deletedTextNoteIds.filter((id) => !savedDeletedNoteIds.has(id));

  const nextRelationships: Record<string, PendingRelationshipRouteChange> = {};
  for (const [relationshipId, offset] of Object.entries(current.relationships)) {
    const savedOffset = saved.relationships[relationshipId];
    if (
      !savedOffset ||
      savedOffset.x !== offset.x ||
      savedOffset.y !== offset.y ||
      savedOffset.sourceY !== offset.sourceY ||
      savedOffset.targetX !== offset.targetX ||
      savedOffset.targetY !== offset.targetY ||
      savedOffset.targetCornerY !== offset.targetCornerY ||
      JSON.stringify(savedOffset.waypoints ?? null) !== JSON.stringify(offset.waypoints ?? null)
    ) {
      nextRelationships[relationshipId] = offset;
    }
  }

  const savedCreatedRelIds = new Set(saved.createdRelationships.map((rel) => rel.tempId));
  const nextCreatedRelationships = current.createdRelationships.filter((rel) => !savedCreatedRelIds.has(rel.tempId));

  const savedDeletedRelIds = new Set(saved.deletedRelationshipIds);
  const nextDeletedRelationshipIds = current.deletedRelationshipIds.filter((id) => !savedDeletedRelIds.has(id));

  const nextChanges: PendingCanvasChanges = {
    diagramId: current.diagramId,
    folderId: current.folderId,
    tables: nextTables,
    createdTables: nextCreatedTables,
    deletedTableIds: nextDeletedTableIds,
    textNotes: nextTextNotes,
    createdTextNotes: nextCreatedTextNotes,
    deletedTextNoteIds: nextDeletedTextNoteIds,
    relationships: nextRelationships,
    createdRelationships: nextCreatedRelationships,
    deletedRelationshipIds: nextDeletedRelationshipIds,
  };

  return hasPendingCanvasChanges(nextChanges) ? nextChanges : null;
}

/**
 * 다이어그램 객체에 미저장 캔버스 변경사항(생성·수정·삭제)을 반영해 화면 표시용 다이어그램을 구성한다.
 */
export function applyPendingChangesToDiagram<
  TTable extends TableLayoutBaseline & {
    name: string;
    displayName: string | null;
    columns: unknown[];
    _count?: { columns: number; foreignKeys: number; references: number };
  },
  TTextNote extends TextNoteBaseline,
  TRelationship extends RelationshipRouteBaseline & {
    foreignKeyTableId: string;
    referencedTableId: string;
  },
  TDiagram extends {
    id: string;
    tables: TTable[];
    textNotes: TTextNote[];
    relationships: TRelationship[];
    _count?: { tables: number; relationships: number };
  },
>(diagram: TDiagram, changes: PendingCanvasChanges | null): TDiagram {
  if (!changes || changes.diagramId !== diagram.id || !hasPendingCanvasChanges(changes)) {
    return diagram;
  }

  const deletedTableSet = new Set(changes.deletedTableIds);
  const deletedNoteSet = new Set(changes.deletedTextNoteIds);
  const deletedRelationshipSet = new Set(changes.deletedRelationshipIds);

  const updatedTables = diagram.tables
    .filter((table) => !deletedTableSet.has(table.id))
    .map((table) => {
      const pending = changes.tables[table.id];
      if (!pending) {
        return table;
      }

      return {
        ...table,
        positionX: pending.positionX,
        positionY: pending.positionY,
        width: pending.width,
        height: pending.height,
      };
    });

  const appendedCreatedTables = changes.createdTables.map(
    (created) =>
      ({
        id: created.tempId,
        name: created.name,
        displayName: created.displayName,
        secondaryName: null,
        description: null,
        positionX: created.positionX,
        positionY: created.positionY,
        width: created.width,
        height: created.height,
        columns: created.columns.map((column) => ({
          ...column,
          defaultValue: null,
          description: null,
        })),
        constraints: [],
        isDetailLoaded: false,
        _count: {
          columns: created.columns.length,
          foreignKeys: 0,
          references: 0,
        },
      }) as unknown as TTable,
  );

  const nextTables = [...updatedTables, ...appendedCreatedTables];

  const updatedTextNotes = diagram.textNotes
    .filter((note) => !deletedNoteSet.has(note.id))
    .map((note) => {
      const pending = changes.textNotes[note.id];
      if (!pending) {
        return note;
      }

      return {
        ...note,
        positionX: pending.positionX ?? note.positionX,
        positionY: pending.positionY ?? note.positionY,
        width: pending.width ?? note.width,
        height: pending.height ?? note.height,
        content: pending.content ?? note.content,
        fontSize: pending.fontSize ?? note.fontSize,
      };
    });

  const appendedCreatedNotes = changes.createdTextNotes.map(
    (created) =>
      ({
        id: created.tempId,
        content: created.content,
        positionX: created.positionX,
        positionY: created.positionY,
        width: created.width,
        height: created.height,
        fontSize: created.fontSize,
      }) as unknown as TTextNote,
  );

  const nextTextNotes = [...updatedTextNotes, ...appendedCreatedNotes];

  const updatedRelationships = diagram.relationships
    .filter(
      (relationship) =>
        !deletedRelationshipSet.has(relationship.id) &&
        !deletedTableSet.has(relationship.foreignKeyTableId) &&
        !deletedTableSet.has(relationship.referencedTableId),
    )
    .map((relationship) => {
      const pending = changes.relationships[relationship.id];
      if (!pending) {
        return relationship;
      }

      return {
        ...relationship,
        routeBendOffsetX: pending.x,
        routeBendOffsetY: pending.y,
        routeSourceOffsetY: pending.sourceY,
        routeTargetOffsetX: pending.targetX,
        routeTargetOffsetY: pending.targetY,
        routeTargetCornerOffsetY: pending.targetCornerY,
        ...(pending.waypoints !== undefined ? { routeWaypoints: pending.waypoints } : {}),
      };
    });

  const appendedCreatedRelationships = changes.createdRelationships.map(
    (created) =>
      ({
        id: created.tempId,
        relationshipType: created.relationshipType,
        manyToManyGroupId: null,
        foreignKeyTableId: created.foreignKeyTableId,
        foreignKeyColumnId: created.foreignKeyColumnId,
        referencedTableId: created.referencedTableId,
        referencedColumnId: created.referencedColumnId,
        routeBendOffsetX: 0,
        routeBendOffsetY: 0,
        routeSourceOffsetY: 0,
        routeTargetOffsetX: 0,
        routeTargetOffsetY: 0,
        routeTargetCornerOffsetY: 0,
        foreignKeyTable: created.foreignKeyTable,
        foreignKeyColumn: created.foreignKeyColumn,
        referencedTable: created.referencedTable,
        referencedColumn: created.referencedColumn,
      }) as unknown as TRelationship,
  );

  const nextRelationships = [...updatedRelationships, ...appendedCreatedRelationships];

  return {
    ...diagram,
    tables: nextTables,
    textNotes: nextTextNotes,
    relationships: nextRelationships,
    ...(diagram._count
      ? {
          _count: {
            tables: nextTables.length,
            relationships: nextRelationships.length,
          },
        }
      : {}),
  };
}
