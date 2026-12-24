import assert from "node:assert/strict";
import test from "node:test";

import {
  areRelationshipRouteWaypointsEqual,
  buildRenderedOrthogonalRoute,
  convertPointsToRouteState,
  createDefaultOrthogonalRouteState,
  dragOrthogonalRouteSegment,
  getBorderAnchorRange,
  getTableRect,
  parseRelationshipRouteWaypoints,
  reconcileRouteState,
  relationshipBorderCornerInset,
  relationshipCanvasMinCoord,
  relationshipEndpointMinStub,
} from "./orthogonal-relationship-route.mjs";

function assertPerpendicularWithCornerInset(rendered, source, target) {
  const sRect = getTableRect(source);
  const tRect = getTableRect(target);
  const sRange = getBorderAnchorRange(sRect, rendered.routeState.sourceSide);
  const tRange = getBorderAnchorRange(tRect, rendered.routeState.targetSide);
  const firstSeg = rendered.routeSegments[0];
  const lastSeg = rendered.routeSegments.at(-1);

  assert.ok(firstSeg && lastSeg, "경로는 최소 1개 이상의 세그먼트를 가져야 한다");

  // source 끝점이 모서리 여백 안쪽이며 보더와 수직으로 바깥을 향하는지 검증한다.
  if (rendered.routeState.sourceSide === "top" || rendered.routeState.sourceSide === "bottom") {
    assert.equal(firstSeg.orientation, "vertical");
    assert.ok(rendered.sourceX >= sRange.min && rendered.sourceX <= sRange.max);
    assert.equal(rendered.sourceY, Math.round(rendered.routeState.sourceSide === "top" ? sRect.top : sRect.bottom));
    if (rendered.routeState.sourceSide === "top") {
      assert.ok(firstSeg.y2 < firstSeg.y1, "top 보더 끝 세그먼트는 위쪽으로 나가야 한다");
    } else {
      assert.ok(firstSeg.y2 > firstSeg.y1, "bottom 보더 끝 세그먼트는 아래쪽으로 나가야 한다");
    }
  } else {
    assert.equal(firstSeg.orientation, "horizontal");
    assert.ok(rendered.sourceY >= sRange.min && rendered.sourceY <= sRange.max);
    assert.equal(rendered.sourceX, Math.round(rendered.routeState.sourceSide === "left" ? sRect.left : sRect.right));
    if (rendered.routeState.sourceSide === "left") {
      assert.ok(firstSeg.x2 < firstSeg.x1, "left 보더 끝 세그먼트는 왼쪽으로 나가야 한다");
    } else {
      assert.ok(firstSeg.x2 > firstSeg.x1, "right 보더 끝 세그먼트는 오른쪽으로 나가야 한다");
    }
  }

  // target 끝점이 모서리 여백 안쪽이며 보더와 수직으로 바깥에서 들어오는지 검증한다.
  if (rendered.routeState.targetSide === "top" || rendered.routeState.targetSide === "bottom") {
    assert.equal(lastSeg.orientation, "vertical");
    assert.ok(rendered.targetX >= tRange.min && rendered.targetX <= tRange.max);
    assert.equal(rendered.targetY, Math.round(rendered.routeState.targetSide === "top" ? tRect.top : tRect.bottom));
    if (rendered.routeState.targetSide === "top") {
      assert.ok(lastSeg.y1 < lastSeg.y2, "top 보더 끝 세그먼트는 위쪽에서 내려와야 한다");
    } else {
      assert.ok(lastSeg.y1 > lastSeg.y2, "bottom 보더 끝 세그먼트는 아래쪽에서 올라와야 한다");
    }
  } else {
    assert.equal(lastSeg.orientation, "horizontal");
    assert.ok(rendered.targetY >= tRange.min && rendered.targetY <= tRange.max);
    assert.equal(rendered.targetX, Math.round(rendered.routeState.targetSide === "left" ? tRect.left : tRect.right));
    if (rendered.routeState.targetSide === "left") {
      assert.ok(lastSeg.x1 < lastSeg.x2, "left 보더 끝 세그먼트는 왼쪽에서 들어와야 한다");
    } else {
      assert.ok(lastSeg.x1 > lastSeg.x2, "right 보더 끝 세그먼트는 오른쪽에서 들어와야 한다");
    }
  }
}

test("DS_PROMO_DAY 바로 아래 세로선을 오른쪽 경계 밖으로 드래그하면 우측 보더로 수직 전환되고 나머지 세그먼트는 고정된다", () => {
  const source = { x: 780, y: 24, width: 340, height: 265 }; // DS_PROMO_DAY (right=1120, bottom=289)
  const target = { x: 50, y: 31, width: 340, height: 320 }; // DS_PROMO (right=390, bottom=351)
  const initialState = {
    bends: [432],
    sourceOffset: 156, // x = 950 + 156 = 1106 (right - 14)
    sourceSide: "bottom",
    targetOffset: 26, // x = 220 + 26 = 246
    targetSide: "bottom",
    version: 2,
  };

  const before = buildRenderedOrthogonalRoute({ routeState: initialState, source, target });
  assert.equal(before.pathD, "M 1106 289 L 1106 432 L 246 432 L 246 351");
  assertPerpendicularWithCornerInset(before, source, target);

  // 1) 세로선(segment-0)을 오른쪽으로 +74px(x=1180) 드래그
  const draggedRightState = dragOrthogonalRouteSegment({
    delta: 74,
    routeState: initialState,
    segmentIndex: 0,
    source,
    target,
  });
  const afterRight = buildRenderedOrthogonalRoute({ routeState: draggedRightState, source, target });

  assert.equal(afterRight.routeState.sourceSide, "right");
  assert.equal(afterRight.pathD, "M 1120 275 L 1180 275 L 1180 432 L 246 432 L 246 351");
  assertPerpendicularWithCornerInset(afterRight, source, target);

  // 2) 새로 생긴 우측 가로 스텁(segment-0)을 위로 -125px(y=150) 드래그하면 우측 보더를 따라 이동한다.
  const stubMovedState = dragOrthogonalRouteSegment({
    delta: -125,
    routeState: draggedRightState,
    segmentIndex: 0,
    source,
    target,
  });
  const afterStubMove = buildRenderedOrthogonalRoute({ routeState: stubMovedState, source, target });

  assert.equal(afterStubMove.pathD, "M 1120 150 L 1180 150 L 1180 432 L 246 432 L 246 351");
  assertPerpendicularWithCornerInset(afterStubMove, source, target);

  // 3) 바깥 세로선(segment-1, x=1180)을 다시 왼쪽으로 -230px(x=950) 되돌리면 하단 보더 3세그먼트로 복귀한다.
  const unwrappedState = dragOrthogonalRouteSegment({
    delta: -230,
    routeState: draggedRightState,
    segmentIndex: 1,
    source,
    target,
  });
  const afterUnwrap = buildRenderedOrthogonalRoute({ routeState: unwrappedState, source, target });

  assert.equal(afterUnwrap.routeState.sourceSide, "bottom");
  assert.equal(afterUnwrap.pathD, "M 950 289 L 950 432 L 246 432 L 246 351");
  assertPerpendicularWithCornerInset(afterUnwrap, source, target);
});

test("source와 target 양쪽 끝 세그먼트 모두 좌/우 경계 밖으로 드래그할 때 완전히 대칭으로 동작한다", () => {
  const source = { x: 780, y: 24, width: 340, height: 265 };
  const target = { x: 50, y: 31, width: 340, height: 320 };
  const initialState = {
    bends: [432],
    sourceOffset: 0,
    sourceSide: "bottom",
    targetOffset: 0,
    targetSide: "bottom",
    version: 2,
  };

  // target(DS_PROMO) 아래 세로선(x=220)을 왼쪽 경계(50) 밖인 x=10(-210px)으로 드래그
  const targetLeftState = dragOrthogonalRouteSegment({
    delta: -210,
    routeState: initialState,
    segmentIndex: 2,
    source,
    target,
  });
  const afterTargetLeft = buildRenderedOrthogonalRoute({ routeState: targetLeftState, source, target });

  assert.equal(afterTargetLeft.routeState.targetSide, "left");
  assert.equal(afterTargetLeft.pathD, "M 950 289 L 950 432 L 10 432 L 10 337 L 50 337");
  assertPerpendicularWithCornerInset(afterTargetLeft, source, target);

  // 다시 target 바깥 세로선(segment-2, x=10)을 오른쪽으로 +210px(x=220) 되돌리면 하단 보더로 복귀한다.
  const targetUnwrappedState = dragOrthogonalRouteSegment({
    delta: 210,
    routeState: targetLeftState,
    segmentIndex: 2,
    source,
    target,
  });
  const afterTargetUnwrap = buildRenderedOrthogonalRoute({ routeState: targetUnwrappedState, source, target });

  assert.equal(afterTargetUnwrap.routeState.targetSide, "bottom");
  assert.equal(afterTargetUnwrap.pathD, "M 950 289 L 950 432 L 220 432 L 220 351");
  assertPerpendicularWithCornerInset(afterTargetUnwrap, source, target);
});

test("보더 안쪽에서 모서리 바로 바깥으로 드래그하면 최소 스텁 길이를 보장하며 전환된다", () => {
  const source = { x: 100, y: 100, width: 200, height: 120 }; // right=300, bottom=220
  const target = { x: 500, y: 100, width: 200, height: 120 };
  const initialState = {
    bends: [300],
    sourceOffset: 0, // x=200
    sourceSide: "bottom",
    targetOffset: 0, // x=600
    targetSide: "bottom",
    version: 2,
  };

  // right(300)을 2px만 넘겨 x=302로 드래그해도 최소 스텁(18px)만큼 바깥(318)에 배치된다.
  const nextState = dragOrthogonalRouteSegment({
    delta: 102,
    routeState: initialState,
    segmentIndex: 0,
    source,
    target,
  });
  const rendered = buildRenderedOrthogonalRoute({ routeState: nextState, source, target });

  assert.equal(rendered.routeState.sourceSide, "right");
  assert.equal(rendered.routeSegments[0].x1, 300);
  assert.equal(rendered.routeSegments[0].x2, 300 + relationshipEndpointMinStub);
  assert.equal(rendered.sourceY, 220 - relationshipBorderCornerInset);
  assertPerpendicularWithCornerInset(rendered, source, target);
});

test("단일 직선 경로를 두 테이블 아래 바깥으로 드래그하면 3세그먼트 U자 경로로 자연 전환된다", () => {
  const source = { x: 100, y: 100, width: 260, height: 180 }; // bottom=280
  const target = { x: 500, y: 100, width: 260, height: 180 }; // bottom=280
  const defaultState = createDefaultOrthogonalRouteState(getTableRect(source), getTableRect(target));

  const before = buildRenderedOrthogonalRoute({ routeState: defaultState, source, target });
  assert.equal(before.pathD, "M 360 190 L 500 190");

  // 테이블 높이 안에서 이동: 직선 유지
  const insideState = dragOrthogonalRouteSegment({
    delta: 40,
    routeState: defaultState,
    segmentIndex: 0,
    source,
    target,
  });
  const inside = buildRenderedOrthogonalRoute({ routeState: insideState, source, target });
  assert.equal(inside.pathD, "M 360 230 L 500 230");

  // 두 테이블 하단(280) 바깥인 y=340(+150px)으로 이동: 하단 보더 U자로 전환
  const belowState = dragOrthogonalRouteSegment({
    delta: 150,
    routeState: defaultState,
    segmentIndex: 0,
    source,
    target,
  });
  const below = buildRenderedOrthogonalRoute({ routeState: belowState, source, target });
  assert.equal(below.routeState.sourceSide, "bottom");
  assert.equal(below.routeState.targetSide, "bottom");
  assert.equal(below.pathD, "M 346 280 L 346 340 L 514 340 L 514 280");
  assertPerpendicularWithCornerInset(below, source, target);
});

test("하단 3세그먼트 경로의 중간 가로선을 두 테이블 사이로 끌어올리면 1세그먼트 직선으로 단순화된다", () => {
  const source = { x: 780, y: 24, width: 340, height: 265 };
  const target = { x: 50, y: 31, width: 340, height: 320 };
  const initialState = {
    bends: [432],
    sourceOffset: 156,
    sourceSide: "bottom",
    targetOffset: 26,
    targetSide: "bottom",
    version: 2,
  };

  // y=432를 y=180(-252px)으로 드래그하면 두 테이블 사이의 직선으로 연결된다.
  const straightState = dragOrthogonalRouteSegment({
    delta: -252,
    routeState: initialState,
    segmentIndex: 1,
    source,
    target,
  });
  const rendered = buildRenderedOrthogonalRoute({ routeState: straightState, source, target });

  assert.equal(rendered.pathD, "M 780 180 L 390 180");
  assertPerpendicularWithCornerInset(rendered, source, target);
});

test("하단 3세그먼트 경로의 중간 가로선을 두 테이블 위쪽 바깥으로 끌어올리면 양쪽 상단 보더로 반전된다", () => {
  const source = { x: 780, y: 100, width: 340, height: 265 };
  const target = { x: 50, y: 100, width: 340, height: 320 };
  const initialState = {
    bends: [480],
    sourceOffset: 0,
    sourceSide: "bottom",
    targetOffset: 0,
    targetSide: "bottom",
    version: 2,
  };

  const aboveState = dragOrthogonalRouteSegment({
    delta: -440, // y = 40 (< top 100)
    routeState: initialState,
    segmentIndex: 1,
    source,
    target,
  });
  const rendered = buildRenderedOrthogonalRoute({ routeState: aboveState, source, target });

  assert.equal(rendered.routeState.sourceSide, "top");
  assert.equal(rendered.routeState.targetSide, "top");
  assert.equal(rendered.pathD, "M 950 100 L 950 40 L 220 40 L 220 100");
  assertPerpendicularWithCornerInset(rendered, source, target);
});

test("테이블을 이동해도 보더 수직 탈출 조건과 꺾임이 안전하게 재정합된다", () => {
  const target = { x: 50, y: 31, width: 340, height: 320 };
  const savedState = {
    bends: [432],
    sourceOffset: 0,
    sourceSide: "bottom",
    targetOffset: 0,
    targetSide: "bottom",
    version: 2,
  };

  // source 테이블을 y=500으로 크게 내려 bends[0](432)보다 아래로 이동시키면 sourceSide가 top으로 전환된다.
  const movedSource = { x: 780, y: 500, width: 340, height: 265 };
  const reconciled = reconcileRouteState(savedState, getTableRect(movedSource), getTableRect(target));
  const rendered = buildRenderedOrthogonalRoute({ routeState: reconciled, source: movedSource, target });

  assert.equal(rendered.routeState.sourceSide, "top");
  assert.equal(rendered.pathD, "M 950 500 L 950 432 L 220 432 L 220 351");
  assertPerpendicularWithCornerInset(rendered, movedSource, target);
});

test("레거시 꼭짓점 배열을 명시적 경로 상태로 변환하면 모서리 여백이 적용된 동일 형태가 복원된다", () => {
  const source = { x: 779.539, y: 24, width: 340, height: 265 };
  const target = { x: 50, y: 31, width: 340, height: 320 };
  const legacyPoints = [
    { x: 1120, y: 289 },
    { x: 1120, y: 432 },
    { x: 246, y: 432 },
    { x: 246, y: 351 },
  ];

  const converted = convertPointsToRouteState(legacyPoints, getTableRect(source), getTableRect(target));
  const rendered = buildRenderedOrthogonalRoute({ routeState: converted, source, target });

  assert.equal(rendered.pathD, "M 1106 289 L 1106 432 L 246 432 L 246 351");
  assertPerpendicularWithCornerInset(rendered, source, target);
});

test("잘못된 JSON 입력은 안전하게 null로 처리하고 동일 경로 비교가 정확히 동작한다", () => {
  assert.equal(parseRelationshipRouteWaypoints(null), null);
  assert.equal(parseRelationshipRouteWaypoints({ version: 1 }), null);
  assert.equal(
    parseRelationshipRouteWaypoints({
      bends: [100, 200], // sameAxis인데 짝수(2) → 무효
      sourceOffset: 0,
      sourceSide: "bottom",
      targetOffset: 0,
      targetSide: "bottom",
      version: 2,
    }),
    null,
  );

  const valid = parseRelationshipRouteWaypoints({
    bends: [1180.4, 431.6],
    sourceOffset: 118.5,
    sourceSide: "right",
    targetOffset: 26,
    targetSide: "bottom",
    version: 2,
  });

  assert.deepEqual(valid, {
    bends: [1180, 432],
    sourceOffset: 119,
    sourceSide: "right",
    targetOffset: 26,
    targetSide: "bottom",
    version: 2,
  });
  assert.equal(areRelationshipRouteWaypointsEqual(valid, { ...valid }), true);
  assert.equal(areRelationshipRouteWaypointsEqual(valid, { ...valid, bends: [1181, 432] }), false);
});

test("관계선 세그먼트를 캔버스 상단·좌측 바깥으로 드래그해도 최소 여백(12px) 안쪽에 머문다", () => {
  const canvasBounds = { minX: relationshipCanvasMinCoord, minY: relationshipCanvasMinCoord };
  const source = { x: 850, y: 140, width: 340, height: 265 };
  const target = { x: 425, y: 477, width: 340, height: 320 };
  const topRoute = {
    bends: [50],
    sourceOffset: 0,
    sourceSide: "top",
    targetOffset: 0,
    targetSide: "top",
    version: 2,
  };

  // 상단 가로선(y=50)을 위로 -150px(y=-100) 드래그해도 minY(12)에서 멈춘다.
  const clampedTopState = dragOrthogonalRouteSegment({
    canvasBounds,
    delta: -150,
    routeState: topRoute,
    segmentIndex: 1,
    source,
    target,
  });
  const clampedTop = buildRenderedOrthogonalRoute({
    canvasBounds,
    routeState: clampedTopState,
    source,
    target,
  });
  assert.equal(clampedTop.routeSegments[1].y1, relationshipCanvasMinCoord);
  assertPerpendicularWithCornerInset(clampedTop, source, target);

  // 좌측 끝에 가까운 테이블(x=24)의 하단 세로선을 왼쪽(-100px)으로 끌어도 minX(12) 바깥으로 나가지 않는다.
  const leftEdgeSource = { x: 24, y: 120, width: 260, height: 180 };
  const rightTarget = { x: 420, y: 120, width: 260, height: 180 };
  const bottomRoute = {
    bends: [360],
    sourceOffset: 0,
    sourceSide: "bottom",
    targetOffset: 0,
    targetSide: "bottom",
    version: 2,
  };

  const clampedLeftState = dragOrthogonalRouteSegment({
    canvasBounds,
    delta: -250,
    routeState: bottomRoute,
    segmentIndex: 0,
    source: leftEdgeSource,
    target: rightTarget,
  });
  const clampedLeft = buildRenderedOrthogonalRoute({
    canvasBounds,
    routeState: clampedLeftState,
    source: leftEdgeSource,
    target: rightTarget,
  });
  assert.equal(clampedLeft.routeState.sourceSide, "left");
  assert.equal(clampedLeft.routeSegments[1].x1, relationshipCanvasMinCoord);
  assertPerpendicularWithCornerInset(clampedLeft, leftEdgeSource, rightTarget);

  // 기존에 음수 좌표로 저장된 경로도 canvasBounds 기준 정합화 시 최소 여백 안으로 복구된다.
  const recovered = buildRenderedOrthogonalRoute({
    canvasBounds,
    routeState: { ...topRoute, bends: [-60] },
    source,
    target,
  });
  assert.equal(recovered.routeSegments[1].y1, relationshipCanvasMinCoord);
});
