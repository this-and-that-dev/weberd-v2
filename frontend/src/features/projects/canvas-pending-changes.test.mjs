import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPendingChangesToDiagram,
  countPendingCanvasChanges,
  hasPendingCanvasChanges,
  hasPendingStructuralCanvasChanges,
  mergePendingRelationshipRoute,
  mergePendingTableLayouts,
  mergePendingTextNoteContent,
  mergePendingTextNoteLayout,
  stagePendingRelationshipDeletion,
  stagePendingTableCreation,
  stagePendingTableDeletions,
  stagePendingTextNoteCreation,
  stagePendingTextNoteDeletion,
  subtractSavedCanvasChanges,
  TEMP_TABLE_ID_PREFIX,
  TEMP_TEXT_NOTE_ID_PREFIX,
} from "./canvas-pending-changes.ts";

const baselineTables = [
  { id: "table-1", name: "users", displayName: "사용자", positionX: 100, positionY: 120, width: 260, height: 180, columns: [] },
  { id: "table-2", name: "orders", displayName: "주문", positionX: 460, positionY: 120, width: 280, height: 220, columns: [] },
];

const baselineNotes = [
  { id: "note-1", content: "메모", positionX: 80, positionY: 360, width: 220, height: 96, fontSize: 16 },
];

const baselineRelationships = [
  {
    id: "rel-1",
    foreignKeyTableId: "table-2",
    referencedTableId: "table-1",
    routeBendOffsetX: 0,
    routeBendOffsetY: 0,
    routeSourceOffsetY: 0,
    routeTargetOffsetX: 0,
    routeTargetOffsetY: 0,
    routeTargetCornerOffsetY: 0,
  },
];

test("테이블 위치·크기 변경 시 미저장 변경이 누적되고 원위치 복귀 시 자동 해제된다", () => {
  const moved = mergePendingTableLayouts(
    null,
    "diag-1",
    "folder-1",
    [{ tableId: "table-1", positionX: 180, positionY: 200, width: 260, height: 180 }],
    baselineTables,
  );

  assert.equal(hasPendingCanvasChanges(moved), true);
  assert.equal(countPendingCanvasChanges(moved), 1);
  assert.deepEqual(moved.tables["table-1"], {
    positionX: 180,
    positionY: 200,
    width: 260,
    height: 180,
  });

  const reverted = mergePendingTableLayouts(
    moved,
    "diag-1",
    "folder-1",
    [{ tableId: "table-1", positionX: 100, positionY: 120, width: 260, height: 180 }],
    baselineTables,
  );

  assert.equal(hasPendingCanvasChanges(reverted), false);
  assert.equal(countPendingCanvasChanges(reverted), 0);
});

test("관계선 꺾은선 이동과 텍스트 오브젝트 이동/크기 조절이 함께 누적되고 다이어그램에 반영된다", () => {
  let pending = mergePendingRelationshipRoute(
    null,
    "diag-1",
    "folder-1",
    "rel-1",
    { x: 40, y: -12, sourceY: 8, targetX: 0, targetY: 0, targetCornerY: 0 },
    baselineRelationships,
  );
  pending = mergePendingTextNoteLayout(
    pending,
    "diag-1",
    "folder-1",
    "note-1",
    { positionX: 140, positionY: 400, width: 260, height: 120 },
    baselineNotes,
  );

  assert.equal(countPendingCanvasChanges(pending), 2);

  const mergedDiagram = applyPendingChangesToDiagram(
    {
      id: "diag-1",
      tables: baselineTables,
      textNotes: baselineNotes,
      relationships: baselineRelationships,
    },
    pending,
  );

  assert.equal(mergedDiagram.relationships[0].routeBendOffsetX, 40);
  assert.equal(mergedDiagram.relationships[0].routeBendOffsetY, -12);
  assert.equal(mergedDiagram.textNotes[0].positionX, 140);
  assert.equal(mergedDiagram.textNotes[0].width, 260);
});

test("저장 완료 후 저장 도중 추가된 최신 변경은 유지되고 저장된 항목만 제거된다", () => {
  const savedSnapshot = mergePendingTableLayouts(
    null,
    "diag-1",
    "folder-1",
    [{ tableId: "table-1", positionX: 180, positionY: 200, width: 260, height: 180 }],
    baselineTables,
  );

  const concurrentChange = mergePendingTableLayouts(
    savedSnapshot,
    "diag-1",
    "folder-1",
    [{ tableId: "table-2", positionX: 520, positionY: 160, width: 280, height: 220 }],
    baselineTables,
  );

  const remaining = subtractSavedCanvasChanges(concurrentChange, savedSnapshot);
  assert.ok(remaining);
  assert.equal(remaining.tables["table-1"], undefined);
  assert.deepEqual(remaining.tables["table-2"], {
    positionX: 520,
    positionY: 160,
    width: 280,
    height: 220,
  });

  const allCleared = subtractSavedCanvasChanges(savedSnapshot, savedSnapshot);
  assert.equal(allCleared, null);
});

test("테이블 삭제·생성, 텍스트 생성·수정·삭제, 관계선 삭제가 즉시 저장 없이 미저장 버퍼와 다이어그램에 반영된다", () => {
  const tempTableId = `${TEMP_TABLE_ID_PREFIX}1`;
  const tempNoteId = `${TEMP_TEXT_NOTE_ID_PREFIX}1`;

  let pending = stagePendingTableDeletions(null, "diag-1", "folder-1", ["table-2"], baselineRelationships);
  assert.equal(hasPendingStructuralCanvasChanges(pending), true);
  assert.deepEqual(pending.deletedTableIds, ["table-2"]);

  pending = stagePendingTableCreation(pending, "diag-1", "folder-1", {
    tempId: tempTableId,
    name: "payments",
    displayName: "결제",
    positionX: 300,
    positionY: 200,
    width: 260,
    height: 180,
    columns: [],
  });
  pending = stagePendingTextNoteCreation(pending, "diag-1", "folder-1", {
    tempId: tempNoteId,
    content: "임시 메모",
    positionX: 50,
    positionY: 50,
    width: 220,
    height: 96,
    fontSize: 16,
  });
  pending = mergePendingTextNoteContent(pending, "diag-1", "folder-1", "note-1", "수정된 메모", 18, baselineNotes);

  const merged = applyPendingChangesToDiagram(
    {
      id: "diag-1",
      tables: baselineTables,
      textNotes: baselineNotes,
      relationships: baselineRelationships,
      _count: { tables: 2, relationships: 1 },
    },
    pending,
  );

  // table-2가 삭제되고 payments가 추가되어 총 2개 테이블, table-2와 연결된 rel-1은 숨김 처리됨
  assert.deepEqual(
    merged.tables.map((t) => t.name),
    ["users", "payments"],
  );
  assert.equal(merged.relationships.length, 0);
  assert.equal(merged.textNotes.length, 2);
  assert.equal(merged.textNotes[0].content, "수정된 메모");

  // 임시 생성된 테이블·텍스트를 삭제하면 버퍼에서 바로 제거된다
  pending = stagePendingTableDeletions(pending, "diag-1", "folder-1", [tempTableId], baselineRelationships);
  pending = stagePendingTextNoteDeletion(pending, "diag-1", "folder-1", tempNoteId);
  pending = stagePendingRelationshipDeletion(pending, "diag-1", "folder-1", "rel-1");
  assert.equal(pending.createdTables.length, 0);
  assert.equal(pending.createdTextNotes.length, 0);
  assert.deepEqual(pending.deletedRelationshipIds, ["rel-1"]);
});

test("명시적 관계선 경로(waypoints) 변경은 미저장 버퍼에 반영되고 원복 시 자동 해제된다", () => {
  const nextWaypoints = {
    version: 2,
    sourceSide: "right",
    sourceOffset: 118,
    targetSide: "bottom",
    targetOffset: 26,
    bends: [1180, 432],
  };

  const pending = mergePendingRelationshipRoute(
    null,
    "diag-1",
    "folder-1",
    "rel-1",
    { x: 0, y: 0, sourceY: 0, targetX: 0, targetY: 0, targetCornerY: 0, waypoints: nextWaypoints },
    baselineRelationships,
  );

  assert.equal(hasPendingCanvasChanges(pending), true);
  assert.deepEqual(pending.relationships["rel-1"].waypoints, nextWaypoints);

  const mergedDiagram = applyPendingChangesToDiagram(
    {
      id: "diag-1",
      tables: baselineTables,
      textNotes: baselineNotes,
      relationships: baselineRelationships,
    },
    pending,
  );
  assert.deepEqual(mergedDiagram.relationships[0].routeWaypoints, nextWaypoints);

  const reverted = mergePendingRelationshipRoute(
    pending,
    "diag-1",
    "folder-1",
    "rel-1",
    { x: 0, y: 0, sourceY: 0, targetX: 0, targetY: 0, targetCornerY: 0, waypoints: null },
    baselineRelationships,
  );
  assert.equal(hasPendingCanvasChanges(reverted), false);
});
