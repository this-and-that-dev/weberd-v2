import assert from "node:assert/strict";
import test from "node:test";

import {
  getCanvasScrollForMiniMapPoint,
  getMiniMapContentBounds,
  getMiniMapViewportRect,
  getResponsiveMiniMapSize,
  getNextMiniMapSize,
  getOrthogonalRelationshipRoute,
  getRelationshipRouteHandleSegments,
  getRelationshipLinePoints,
  getNextCanvasZoom,
  getNextTableNodeSize,
  getMaximumTableNodeHeight,
  getMinimumTableNodeHeight,
  getNextRelationshipRouteOffsetForSegmentDrag,
  getVisibleTableColumnCount,
  getMiniMapBounds,
  relationshipBorderCornerInset,
  tableColumnRowHeight,
  tableHeaderHeight,
  tableNodeHeight,
  tableNodeWidth,
} from "./diagram-canvas-view.mjs";

function getTableRect(table) {
  const width = table.width ?? tableNodeWidth;
  const height = table.height ?? tableNodeHeight;

  return {
    bottom: Math.round(table.y + height),
    left: Math.round(table.x),
    right: Math.round(table.x + width),
    top: Math.round(table.y),
  };
}

function getEndpointSide(rect, point) {
  const tolerance = 2;
  const candidates = [
    point.y >= rect.top - tolerance && point.y <= rect.bottom + tolerance
      ? { side: "left", distance: Math.abs(point.x - rect.left) }
      : null,
    point.y >= rect.top - tolerance && point.y <= rect.bottom + tolerance
      ? { side: "right", distance: Math.abs(point.x - rect.right) }
      : null,
    point.x >= rect.left - tolerance && point.x <= rect.right + tolerance
      ? { side: "top", distance: Math.abs(point.y - rect.top) }
      : null,
    point.x >= rect.left - tolerance && point.x <= rect.right + tolerance
      ? { side: "bottom", distance: Math.abs(point.y - rect.bottom) }
      : null,
  ].filter(Boolean);

  candidates.sort((first, second) => first.distance - second.distance);

  return candidates[0]?.side ?? null;
}

function isEndpointSegmentPerpendicularToTable(route, table, endpoint) {
  const rect = getTableRect(table);
  const points = endpoint === "source"
    ? [
        { x: route.sourceX, y: route.sourceY },
        route.routeSegments[0] ? { x: route.routeSegments[0].x2, y: route.routeSegments[0].y2 } : null,
      ]
    : [
        { x: route.targetX, y: route.targetY },
        route.routeSegments.at(-1) ? { x: route.routeSegments.at(-1).x1, y: route.routeSegments.at(-1).y1 } : null,
      ];
  const [point, adjacentPoint] = points;
  const side = getEndpointSide(rect, point);

  if (!side || !adjacentPoint) {
    return false;
  }

  const segmentIsHorizontal = point.y === adjacentPoint.y;
  const segmentIsVertical = point.x === adjacentPoint.x;

  return side === "left" || side === "right" ? segmentIsHorizontal : segmentIsVertical;
}

function applyRouteSegmentDragOffset(bendOffset, segment, delta, source, target) {
  return getNextRelationshipRouteOffsetForSegmentDrag({
    bendOffset,
    delta,
    dragOffsetKey: segment.dragOffsetKey,
    dragOffsetKeys: segment.dragOffsetKeys,
    orientation: segment.orientation,
    segmentId: segment.id,
    source,
    startCoordinate: segment.orientation === "horizontal" ? segment.y1 : segment.x1,
    target,
  });
}

function getSegmentDragCoordinate(segment) {
  return segment.orientation === "horizontal" ? segment.y1 : segment.x1;
}

function assertRouteSegmentDragAxesMatchOrientation(route) {
  for (const segment of route.routeSegments ?? []) {
    assert.equal(segment.dragAxis, segment.orientation === "horizontal" ? "y" : "x");
  }
}

test("clamps canvas zoom within the supported range", () => {
  assert.equal(getNextCanvasZoom(0.4, -0.2), 0.25);
  assert.equal(getNextCanvasZoom(1, 0.2), 1.2);
  assert.equal(getNextCanvasZoom(1.9, 0.2), 2);
});

test("uses a compact minimap size only on mobile viewports", () => {
  assert.deepEqual(getResponsiveMiniMapSize(false), {
    height: 90,
    width: 144,
  });
  assert.deepEqual(getResponsiveMiniMapSize(true), {
    height: 72,
    width: 112,
  });
});

test("computes minimap bounds with node size padding", () => {
  const bounds = getMiniMapBounds([
    { x: 100, y: 80 },
    { x: 460, y: 300 },
  ]);

  assert.deepEqual(bounds, {
    height: 300 + tableNodeHeight + 20 - 60,
    maxX: 460 + tableNodeWidth + 20,
    maxY: 300 + tableNodeHeight + 20,
    minX: 80,
    minY: 60,
    width: 460 + tableNodeWidth + 20 - 80,
  });
});

test("computes minimap bounds with resized table node dimensions", () => {
  const bounds = getMiniMapBounds([
    { x: 100, y: 80, width: 340, height: 180 },
    { x: 460, y: 300, width: 280, height: 140 },
  ]);

  assert.deepEqual(bounds, {
    height: 300 + 140 + 20 - 60,
    maxX: 760,
    maxY: 460,
    minX: 80,
    minY: 60,
    width: 680,
  });
});

test("resizes table nodes within supported bounds", () => {
  assert.deepEqual(
    getNextTableNodeSize({
      deltaX: 72,
      deltaY: 44,
      minHeight: 120,
      startHeight: tableNodeHeight,
      startWidth: tableNodeWidth,
    }),
    {
      height: tableNodeHeight + 44,
      width: tableNodeWidth + 72,
    },
  );

  assert.deepEqual(
    getNextTableNodeSize({
      deltaX: -500,
      deltaY: -500,
      minHeight: 170,
      startHeight: tableNodeHeight,
      startWidth: tableNodeWidth,
    }),
    {
      height: 170,
      width: 196,
    },
  );

  assert.deepEqual(
    getNextTableNodeSize({
      deltaX: -20,
      deltaY: -220,
      minHeight: 120,
      startHeight: 350,
      startWidth: 260,
    }),
    {
      height: 130,
      width: 240,
    },
  );
});

test("keeps at least three table columns visible when shrinking", () => {
  assert.equal(getMinimumTableNodeHeight({ columnCount: 0 }), 96);
  assert.equal(getMinimumTableNodeHeight({ columnCount: 2 }), 96);
  assert.equal(getMinimumTableNodeHeight({ columnCount: 9 }), 133);

  assert.deepEqual(
    getNextTableNodeSize({
      deltaX: 0,
      deltaY: -400,
      minHeight: getMinimumTableNodeHeight({ columnCount: 9 }),
      startHeight: 350,
      startWidth: 260,
    }),
    {
      height: 133,
      width: 260,
    },
  );

  assert.equal(
    getVisibleTableColumnCount({
      columnCount: 9,
      nodeHeight: getMinimumTableNodeHeight({ columnCount: 9 }),
    }),
    3,
  );
});

test("reveals hidden table columns as node height grows", () => {
  assert.equal(
    getVisibleTableColumnCount({
      columnCount: 9,
      nodeHeight: 258,
    }),
    8,
  );

  assert.equal(
    getVisibleTableColumnCount({
      columnCount: 9,
      nodeHeight: 300,
    }),
    9,
  );

  assert.equal(
    getVisibleTableColumnCount({
      columnCount: 16,
      nodeHeight: 520,
    }),
    16,
  );
});

test("allows auto fitting table nodes with many columns beyond the compact resize height", () => {
  const fullFortyColumnHeight = tableHeaderHeight + 40 * tableColumnRowHeight;
  const maximumHeight = getMaximumTableNodeHeight({ columnCount: 40 });

  assert.equal(maximumHeight, fullFortyColumnHeight);

  assert.deepEqual(
    getNextTableNodeSize({
      deltaX: 0,
      deltaY: fullFortyColumnHeight - tableNodeHeight,
      maxHeight: maximumHeight,
      minHeight: 120,
      startHeight: tableNodeHeight,
      startWidth: tableNodeWidth,
    }),
    {
      height: fullFortyColumnHeight,
      width: tableNodeWidth,
    },
  );
});

test("maps canvas scroll position to a minimap viewport rectangle", () => {
  const viewport = getMiniMapViewportRect({
    clientHeight: 300,
    clientWidth: 400,
    miniMapHeight: 100,
    miniMapWidth: 200,
    scrollHeight: 900,
    scrollLeft: 300,
    scrollTop: 150,
    scrollWidth: 1200,
  });

  assert.deepEqual(viewport, {
    height: 33.33333333333333,
    width: 66.66666666666666,
    x: 50,
    y: 16.666666666666668,
  });
});

test("maps a minimap point to centered canvas scroll coordinates", () => {
  const scroll = getCanvasScrollForMiniMapPoint({
    clientHeight: 300,
    clientWidth: 400,
    miniMapHeight: 100,
    miniMapWidth: 200,
    pointX: 100,
    pointY: 50,
    scrollHeight: 900,
    scrollWidth: 1200,
  });

  assert.deepEqual(scroll, {
    left: 400,
    top: 300,
  });
});

test("uses scaled scrollable content as minimap bounds", () => {
  assert.deepEqual(
    getMiniMapContentBounds({
      canvasScale: 1.5,
      scrollHeight: 900,
      scrollWidth: 1200,
    }),
    {
      height: 600,
      maxX: 800,
      maxY: 600,
      minX: 0,
      minY: 0,
      width: 800,
    },
  );
});

test("fills minimap viewport when scaled canvas cannot scroll horizontally", () => {
  const bounds = getMiniMapContentBounds({
    canvasScale: 2,
    scrollHeight: 800,
    scrollWidth: 400,
  });
  const viewport = getMiniMapViewportRect({
    bounds,
    canvasScale: 2,
    clientHeight: 300,
    clientWidth: 400,
    miniMapHeight: 90,
    miniMapWidth: 144,
    scrollHeight: 800,
    scrollLeft: 0,
    scrollTop: 0,
    scrollWidth: 400,
  });

  assert.equal(viewport.width, 144);
  assert.equal(viewport.x, 0);
});

test("resizes minimap from the top-left handle within supported bounds", () => {
  assert.deepEqual(
    getNextMiniMapSize({
      deltaX: -40,
      deltaY: -24,
      startHeight: 90,
      startWidth: 144,
    }),
    {
      height: 114,
      width: 184,
    },
  );

  assert.deepEqual(
    getNextMiniMapSize({
      deltaX: 120,
      deltaY: 80,
      startHeight: 90,
      startWidth: 144,
    }),
    {
      height: 72,
      width: 112,
    },
  );

  assert.deepEqual(
    getNextMiniMapSize({
      deltaX: -300,
      deltaY: -300,
      startHeight: 90,
      startWidth: 144,
    }),
    {
      height: 196,
      width: 300,
    },
  );
});

test("places relationship line endpoints on table edges", () => {
  assert.deepEqual(
    getRelationshipLinePoints({
      source: { x: 100, y: 80 },
      target: { x: 460, y: 80 },
    }),
    {
      sourceX: 328,
      sourceY: 118,
      targetX: 460,
      targetY: 118,
      labelX: 394,
      labelY: 118,
      labelHeight: 22,
      labelRadius: 11,
      labelWidth: 42,
      labelFontSize: 11,
      labelIsCompact: false,
    },
  );
});

test("offsets only the many-side marker away from table edges", () => {
  assert.deepEqual(
    getRelationshipLinePoints({
      source: { x: 100, y: 80 },
      sourceMarkerGap: 14,
      target: { x: 460, y: 80 },
    }),
    {
      sourceX: 342,
      sourceY: 118,
      targetX: 460,
      targetY: 118,
      labelX: 401,
      labelY: 136,
      labelHeight: 22,
      labelRadius: 11,
      labelWidth: 42,
      labelFontSize: 11,
      labelIsCompact: false,
    },
  );
});

test("places relationship line endpoints on dynamic table heights", () => {
  assert.deepEqual(
    getRelationshipLinePoints({
      source: { x: 100, y: 80, height: 292 },
      target: { x: 460, y: 80, height: 292 },
    }),
    {
      sourceX: 328,
      sourceY: 226,
      targetX: 460,
      targetY: 226,
      labelX: 394,
      labelY: 226,
      labelHeight: 22,
      labelRadius: 11,
      labelWidth: 42,
      labelFontSize: 11,
      labelIsCompact: false,
    },
  );
});

test("keeps relationship labels centered on long lines", () => {
  assert.deepEqual(
    getRelationshipLinePoints({
      source: { x: 100, y: 80 },
      target: { x: 760, y: 80 },
    }),
    {
      sourceX: 328,
      sourceY: 118,
      targetX: 760,
      targetY: 118,
      labelX: 544,
      labelY: 118,
      labelHeight: 22,
      labelRadius: 11,
      labelWidth: 42,
      labelFontSize: 11,
      labelIsCompact: false,
    },
  );
});

test("builds simplest orthogonal route with perpendicular table feet", () => {
  const source = { x: 100, y: 80 };
  const target = { x: 460, y: 260 };
  const route = getOrthogonalRelationshipRoute({ source, target });

  // 대각 배치에서는 3세그먼트보다 꺾은점이 적은 2세그먼트 L자 경로를 우선한다.
  assert.equal(route.routeSegments.length, 2);
  assert.equal(isEndpointSegmentPerpendicularToTable(route, source, "source"), true);
  assert.equal(isEndpointSegmentPerpendicularToTable(route, target, "target"), true);
  assertRouteSegmentDragAxesMatchOrientation(route);
});

test("keeps orthogonal relationship markers visible outside table borders when marker gaps are given", () => {
  const source = { x: 100, y: 80 };
  const target = { x: 160, y: 260 };
  const route = getOrthogonalRelationshipRoute({
    source,
    sourceMarkerGap: 14,
    target,
    targetMarkerGap: 14,
  });

  // 수평으로 겹친 상하 테이블은 1세그먼트 직선으로 연결되며 양끝 마커 간격이 보더 바깥에 적용된다.
  assert.equal(route.sourceY, 80 + tableNodeHeight + 14);
  assert.equal(route.targetY, 260 - 14);
  assert.equal(route.sourceX, route.targetX);
  assertRouteSegmentDragAxesMatchOrientation(route);
});

test("applies persisted explicit routeWaypoints directly and restores exact coordinates", () => {
  const source = { x: 780, y: 24, width: 340, height: 265 };
  const target = { x: 50, y: 31, width: 340, height: 320 };
  const waypoints = {
    bends: [1180, 432],
    sourceOffset: 118,
    sourceSide: "right",
    targetOffset: 26,
    targetSide: "bottom",
    version: 2,
  };

  const route = getOrthogonalRelationshipRoute({
    bendOffset: { waypoints },
    source,
    target,
  });

  assert.equal(route.pathD, "M 1120 275 L 1180 275 L 1180 432 L 246 432 L 246 351");
  assert.equal(isEndpointSegmentPerpendicularToTable(route, source, "source"), true);
  assert.equal(isEndpointSegmentPerpendicularToTable(route, target, "target"), true);
  assertRouteSegmentDragAxesMatchOrientation(route);
});

test("moves both source and target bottom vertical legs symmetrically across right and left table borders", () => {
  const source = { x: 780, y: 24, width: 340, height: 265 };
  const target = { x: 50, y: 31, width: 340, height: 320 };
  const startOffset = {
    sourceY: 0,
    targetCornerY: 0,
    targetX: 0,
    targetY: 0,
    waypoints: {
      bends: [432],
      sourceOffset: 156,
      sourceSide: "bottom",
      targetOffset: 26,
      targetSide: "bottom",
      version: 2,
    },
    x: 0,
    y: 0,
  };

  const startRoute = getOrthogonalRelationshipRoute({ bendOffset: startOffset, source, target });
  assert.equal(startRoute.pathD, "M 1106 289 L 1106 432 L 246 432 L 246 351");

  // source(DS_PROMO_DAY) 아래 세로선을 오른쪽(+74px → x=1180)으로 드래그하면 우측 보더로 수직 전환된다.
  const afterSourceRightOffset = applyRouteSegmentDragOffset(
    startOffset,
    startRoute.routeSegments[0],
    74,
    source,
    target,
  );
  const afterSourceRight = getOrthogonalRelationshipRoute({
    bendOffset: afterSourceRightOffset,
    source,
    target,
  });

  assert.equal(afterSourceRight.pathD, "M 1120 275 L 1180 275 L 1180 432 L 246 432 L 246 351");
  assert.equal(afterSourceRight.sourceY, 289 - relationshipBorderCornerInset);
  assert.equal(isEndpointSegmentPerpendicularToTable(afterSourceRight, source, "source"), true);
  assert.equal(isEndpointSegmentPerpendicularToTable(afterSourceRight, target, "target"), true);

  // target(DS_PROMO) 아래 세로선을 왼쪽(-236px → x=10)으로 드래그해도 동일하게 좌측 보더로 수직 전환된다.
  const afterTargetLeftOffset = applyRouteSegmentDragOffset(
    afterSourceRightOffset,
    afterSourceRight.routeSegments[3],
    -236,
    source,
    target,
  );
  const afterTargetLeft = getOrthogonalRelationshipRoute({
    bendOffset: afterTargetLeftOffset,
    source,
    target,
  });

  assert.equal(afterTargetLeft.pathD, "M 1120 275 L 1180 275 L 1180 432 L 10 432 L 10 337 L 50 337");
  assert.equal(afterTargetLeft.targetY, 351 - relationshipBorderCornerInset);
  assert.equal(isEndpointSegmentPerpendicularToTable(afterTargetLeft, source, "source"), true);
  assert.equal(isEndpointSegmentPerpendicularToTable(afterTargetLeft, target, "target"), true);
});

test("keeps orthogonal horizontal bend y fixed when dragging vertical legs on a bottom-to-bottom route", () => {
  const source = { x: 796, y: 35, width: 340, height: 265 };
  const target = { x: 50, y: 31, width: 340, height: 320 };
  const startOffset = { x: 314, y: 101, sourceY: -24, targetX: -2, targetY: 298, targetCornerY: 225 };
  const startRoute = getOrthogonalRelationshipRoute({ bendOffset: startOffset, source, target });
  const sourceLeg = startRoute.routeSegments.find((segment) => segment.id === "segment-0");
  const horizontalBridge = startRoute.routeSegments.find((segment) => segment.id === "segment-1");
  const targetLegStart = startRoute.routeSegments.find((segment) => segment.id === "segment-2");

  assert.ok(sourceLeg && horizontalBridge && targetLegStart);

  const afterSourceDragOffset = applyRouteSegmentDragOffset(startOffset, sourceLeg, -80, source, target);
  const afterSourceDragRoute = getOrthogonalRelationshipRoute({
    bendOffset: afterSourceDragOffset,
    source,
    target,
  });
  const movedSourceLeg = afterSourceDragRoute.routeSegments.find((segment) => segment.id === "segment-0");
  const movedBridge = afterSourceDragRoute.routeSegments.find((segment) => segment.id === "segment-1");
  const targetLeg = afterSourceDragRoute.routeSegments.find((segment) => segment.id === "segment-2");

  assert.ok(movedSourceLeg && movedBridge && targetLeg);
  assert.equal(movedSourceLeg.x1, sourceLeg.x1 - 80);
  assert.equal(movedBridge.y1, horizontalBridge.y1);
  assert.equal(targetLeg.x1, targetLegStart.x1);

  // 이어서 좌측 세로 세그먼트를 드래그해도 중간 가로선 y 좌표가 그대로 유지된다.
  const afterTargetDragOffset = applyRouteSegmentDragOffset(afterSourceDragOffset, targetLeg, 30, source, target);
  const afterTargetDragRoute = getOrthogonalRelationshipRoute({
    bendOffset: afterTargetDragOffset,
    source,
    target,
  });
  const finalBridge = afterTargetDragRoute.routeSegments.find((segment) => segment.id === "segment-1");
  const finalTargetLeg = afterTargetDragRoute.routeSegments.find((segment) => segment.id === "segment-2");

  assert.ok(finalBridge && finalTargetLeg);
  assert.equal(finalTargetLeg.x1, targetLegStart.x1 + 30);
  assert.equal(finalBridge.y1, horizontalBridge.y1);

  // 다시 좌측 세로 세그먼트를 -30px 되돌려도 튕기지 않고 정확히 복귀한다.
  const backTargetDragOffset = applyRouteSegmentDragOffset(afterTargetDragOffset, finalTargetLeg, -30, source, target);
  const backTargetDragRoute = getOrthogonalRelationshipRoute({
    bendOffset: backTargetDragOffset,
    source,
    target,
  });
  const backBridge = backTargetDragRoute.routeSegments.find((segment) => segment.id === "segment-1");
  const backTargetLeg = backTargetDragRoute.routeSegments.find((segment) => segment.id === "segment-2");

  assert.ok(backBridge && backTargetLeg);
  assert.equal(backTargetLeg.x1, targetLegStart.x1);
  assert.equal(backBridge.y1, horizontalBridge.y1);
});

test("keeps non-dragged parallel segments fixed when dragging any segment on a 4-segment route", () => {
  const source = { x: 780, y: 24, width: 340, height: 265 };
  const target = { x: 50, y: 31, width: 340, height: 320 };
  const startOffset = {
    sourceY: 0,
    targetCornerY: 0,
    targetX: 0,
    targetY: 0,
    waypoints: {
      bends: [1180, 432],
      sourceOffset: 0,
      sourceSide: "right",
      targetOffset: 26,
      targetSide: "bottom",
      version: 2,
    },
    x: 0,
    y: 0,
  };
  const baseRoute = getOrthogonalRelationshipRoute({ bendOffset: startOffset, source, target });

  for (const segment of baseRoute.routeSegments) {
    const delta = segment.id === "segment-0" ? -30 : 25;
    const movedOffset = applyRouteSegmentDragOffset(startOffset, segment, delta, source, target);
    const movedRoute = getOrthogonalRelationshipRoute({ bendOffset: movedOffset, source, target });

    for (const sibling of baseRoute.routeSegments) {
      const movedSibling = movedRoute.routeSegments.find((candidate) => candidate.id === sibling.id);
      assert.ok(movedSibling, `${sibling.id} must remain present`);
      const expected = sibling.id === segment.id
        ? getSegmentDragCoordinate(sibling) + delta
        : getSegmentDragCoordinate(sibling);
      assert.equal(getSegmentDragCoordinate(movedSibling), expected);
    }
  }
});

test("keeps relationship segment drag direction and perpendicular feet across all table relative positions", () => {
  const cases = [
    {
      name: "source table moved above the target",
      source: { x: 420, y: -360, width: 340, height: 290 },
      target: { x: 270, y: 60, width: 340, height: 296 },
    },
    {
      name: "source table moved left of the target",
      source: { x: -250, y: 90, width: 340, height: 290 },
      target: { x: 270, y: 60, width: 340, height: 296 },
    },
    {
      name: "source table moved below the target",
      source: { x: 380, y: 640, width: 340, height: 290 },
      target: { x: 270, y: 60, width: 340, height: 296 },
    },
    {
      name: "source table moved right of the target",
      source: { x: 1007, y: 396, width: 340, height: 290 },
      target: { x: 270, y: 60, width: 340, height: 296 },
    },
  ];

  for (const testCase of cases) {
    const route = getOrthogonalRelationshipRoute({
      bendOffset: { sourceY: 24, targetX: -60, targetY: 18, targetCornerY: 0, x: 80, y: -70 },
      source: testCase.source,
      target: testCase.target,
    });

    assert.equal(isEndpointSegmentPerpendicularToTable(route, testCase.source, "source"), true, testCase.name);
    assert.equal(isEndpointSegmentPerpendicularToTable(route, testCase.target, "target"), true, testCase.name);
    assertRouteSegmentDragAxesMatchOrientation(route);

    for (const segment of getRelationshipRouteHandleSegments(route.routeSegments)) {
      const movedOffset = applyRouteSegmentDragOffset(
        { waypoints: route.routeState },
        segment,
        20,
        testCase.source,
        testCase.target,
      );
      const movedRoute = getOrthogonalRelationshipRoute({
        bendOffset: movedOffset,
        source: testCase.source,
        target: testCase.target,
      });

      assert.equal(isEndpointSegmentPerpendicularToTable(movedRoute, testCase.source, "source"), true, testCase.name);
      assert.equal(isEndpointSegmentPerpendicularToTable(movedRoute, testCase.target, "target"), true, testCase.name);
      assertRouteSegmentDragAxesMatchOrientation(movedRoute);
    }
  }
});

test("renders vertical relationship route handles after horizontal handles at shared corners", () => {
  const route = getOrthogonalRelationshipRoute({
    bendOffset: {
      waypoints: {
        bends: [432],
        sourceOffset: 0,
        sourceSide: "bottom",
        targetOffset: 0,
        targetSide: "bottom",
        version: 2,
      },
    },
    source: { x: 780, y: 24, width: 340, height: 265 },
    target: { x: 50, y: 31, width: 340, height: 320 },
  });
  const handleSegments = getRelationshipRouteHandleSegments(route.routeSegments);

  assert.deepEqual(
    handleSegments.map((segment) => ({
      id: segment.id,
      orientation: segment.orientation,
    })),
    [
      { id: "segment-1", orientation: "horizontal" },
      { id: "segment-0", orientation: "vertical" },
      { id: "segment-2", orientation: "vertical" },
    ],
  );
});
