/**
 * 명시적 직각 관계선 라우팅 및 세그먼트 드래그 계산 모듈.
 *
 * 기존 6개 비대칭 오프셋 + 역산 솔버 구조에서 발생하던 source/target 비대칭,
 * 모서리 면 오판, 드래그 시 비인접 세그먼트 튐 문제를 구조적으로 제거하기 위해
 * 양끝 보더 면(sourceSide/targetSide), 보더 중심 오프셋(sourceOffset/targetOffset),
 * 중간 꺾임 축 좌표 배열(bends)을 직접 기하학 연산으로 다룬다.
 */

export const defaultRelationshipTableWidth = 260;
export const defaultRelationshipTableHeight = 92;

/**
 * 까마귀발/단일선 마커가 테이블 꼭짓점 밖으로 삐져나오지 않고
 * 어느 변에 속하는지 항상 유일하게 판별되도록 확보하는 보더 양 끝 안쪽 여백(px).
 */
export const relationshipBorderCornerInset = 14;

/**
 * 보더에서 90도로 빠져나가는 끝 세그먼트에 마커가 꺾임과 겹치지 않고
 * 방향(orient="auto")이 안정적으로 잡히도록 보장하는 최소 스텁 길이(px).
 */
export const relationshipEndpointMinStub = 18;

/**
 * 관계선 세그먼트와 핸들이 캔버스 상단·좌측 경계 바깥으로 잘리지 않도록 유지하는 최소 좌표(px).
 */
export const relationshipCanvasMinCoord = 12;

const validSides = new Set(["top", "bottom", "left", "right"]);
const maxRouteBends = 5;

function clamp(value, min, max) {
  if (min > max) {
    return (min + max) / 2;
  }

  return Math.min(max, Math.max(min, value));
}

export function isVerticalBorderSide(side) {
  return side === "top" || side === "bottom";
}

export function getOppositeBorderSide(side) {
  if (side === "top") return "bottom";
  if (side === "bottom") return "top";
  if (side === "left") return "right";
  return "left";
}

function getAdjacentSidesForBorder(side) {
  if (isVerticalBorderSide(side)) {
    return { maxSide: "right", minSide: "left" };
  }

  return { maxSide: "bottom", minSide: "top" };
}

export function getTableRect(node) {
  const rawX = node?.x ?? 0;
  const rawY = node?.y ?? 0;
  const rawWidth = node?.width ?? defaultRelationshipTableWidth;
  const rawHeight = node?.height ?? defaultRelationshipTableHeight;
  // SVG 픽셀 좌표와 오프셋 왕복 계산에서 .5 반올림 오차가 누적되지 않도록
  // 테이블 경계와 중심 좌표를 정수 픽셀 격자로 정규화한다.
  const left = Math.round(rawX);
  const top = Math.round(rawY);
  const right = Math.round(rawX + rawWidth);
  const bottom = Math.round(rawY + rawHeight);
  const width = Math.max(0, right - left);
  const height = Math.max(0, bottom - top);

  return {
    bottom,
    centerX: Math.round((left + right) / 2),
    centerY: Math.round((top + bottom) / 2),
    height,
    left,
    right,
    top,
    width,
  };
}

function getEffectiveCornerInset(span) {
  return Math.min(relationshipBorderCornerInset, Math.floor(Math.max(0, span) / 2));
}

/**
 * 주어진 테이블 보더의 유효 앵커 배치 범위(모서리 여백 적용)와 원본 경계를 반환한다.
 */
export function getBorderAnchorRange(rect, side) {
  if (isVerticalBorderSide(side)) {
    const inset = getEffectiveCornerInset(rect.width);
    return {
      center: rect.centerX,
      inset,
      max: rect.right - inset,
      min: rect.left + inset,
      rawMax: rect.right,
      rawMin: rect.left,
    };
  }

  const inset = getEffectiveCornerInset(rect.height);
  return {
    center: rect.centerY,
    inset,
    max: rect.bottom - inset,
    min: rect.top + inset,
    rawMax: rect.bottom,
    rawMin: rect.top,
  };
}

function getBorderEdgeCoord(rect, side) {
  if (side === "top") return rect.top;
  if (side === "bottom") return rect.bottom;
  if (side === "left") return rect.left;
  return rect.right;
}

function getOutwardDirection(side) {
  return side === "top" || side === "left" ? -1 : 1;
}

function isCoordOutwardOfSide(rect, side, coord, minDistance = 1) {
  const edge = getBorderEdgeCoord(rect, side);
  const direction = getOutwardDirection(side);

  return direction > 0 ? coord >= edge + minDistance : coord <= edge - minDistance;
}

function getOutwardStubCoord(rect, side, desiredCoord, minStub = relationshipEndpointMinStub, canvasBounds = null) {
  const edge = getBorderEdgeCoord(rect, side);
  const direction = getOutwardDirection(side);
  const rawStub = direction > 0
    ? Math.round(Math.max(desiredCoord, edge + minStub))
    : Math.round(Math.min(desiredCoord, edge - minStub));

  return clampCoordToCanvasBounds(rawStub, isVerticalBorderSide(side) ? "y" : "x", canvasBounds);
}

function clampCoordToCanvasBounds(coord, axis, canvasBounds) {
  if (!canvasBounds) {
    return Math.round(coord);
  }

  let result = Math.round(coord);
  const minLimit = axis === "x" ? canvasBounds.minX : canvasBounds.minY;
  const maxLimit = axis === "x" ? canvasBounds.maxX : canvasBounds.maxY;

  if (Number.isFinite(minLimit)) {
    result = Math.max(Math.round(minLimit), result);
  }

  if (Number.isFinite(maxLimit)) {
    result = Math.min(Math.round(maxLimit), result);
  }

  return result;
}

function hasOutwardCanvasSpace(rect, side, canvasBounds) {
  if (!canvasBounds) {
    return true;
  }

  const edge = getBorderEdgeCoord(rect, side);
  const direction = getOutwardDirection(side);
  const axis = isVerticalBorderSide(side) ? "y" : "x";
  const candidate = clampCoordToCanvasBounds(edge + direction, axis, canvasBounds);

  return direction > 0 ? candidate >= edge + 1 : candidate <= edge - 1;
}

function clampRouteStateBendsToCanvasBounds(state, canvasBounds) {
  if (!canvasBounds || state.bends.length === 0) {
    return state;
  }

  let bendIsHorizontalY = isVerticalBorderSide(state.sourceSide);
  const nextBends = state.bends.map((bend) => {
    const axis = bendIsHorizontalY ? "y" : "x";
    bendIsHorizontalY = !bendIsHorizontalY;
    return clampCoordToCanvasBounds(bend, axis, canvasBounds);
  });

  return {
    ...state,
    bends: nextBends,
  };
}

function isPolylineWithinCanvasBounds(points, canvasBounds) {
  if (!canvasBounds) {
    return true;
  }

  for (const point of points) {
    if (Number.isFinite(canvasBounds.minX) && point.x < canvasBounds.minX) {
      return false;
    }
    if (Number.isFinite(canvasBounds.minY) && point.y < canvasBounds.minY) {
      return false;
    }
    if (Number.isFinite(canvasBounds.maxX) && point.x > canvasBounds.maxX) {
      return false;
    }
    if (Number.isFinite(canvasBounds.maxY) && point.y > canvasBounds.maxY) {
      return false;
    }
  }

  return true;
}

function getAnchorPoint(rect, side, offset, markerGap = 0) {
  const range = getBorderAnchorRange(rect, side);
  const along = Math.round(clamp(range.center + offset, range.min, range.max));

  if (side === "top") {
    return { x: along, y: Math.round(rect.top - markerGap) };
  }
  if (side === "bottom") {
    return { x: along, y: Math.round(rect.bottom + markerGap) };
  }
  if (side === "left") {
    return { x: Math.round(rect.left - markerGap), y: along };
  }

  return { x: Math.round(rect.right + markerGap), y: along };
}

/**
 * 외부 입력(DB JSON, FormData 등)을 안전한 명시적 직각 경로 객체로 검증·정규화한다.
 * 손상되거나 스키마가 맞지 않는 값이면 예외를 던지지 않고 null을 반환해 기본 경로로 복구한다.
 */
export function parseRelationshipRouteWaypoints(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  if (value.version !== 2) {
    return null;
  }

  if (!validSides.has(value.sourceSide) || !validSides.has(value.targetSide)) {
    return null;
  }

  const sourceOffset = Number(value.sourceOffset);
  const targetOffset = Number(value.targetOffset);

  if (!Number.isFinite(sourceOffset) || !Number.isFinite(targetOffset) || !Array.isArray(value.bends)) {
    return null;
  }

  if (value.bends.length > maxRouteBends + 2) {
    return null;
  }

  const bends = [];
  for (const bend of value.bends) {
    const numeric = Number(bend);
    if (!Number.isFinite(numeric)) {
      return null;
    }
    bends.push(Math.round(numeric));
  }

  const sameAxis = isVerticalBorderSide(value.sourceSide) === isVerticalBorderSide(value.targetSide);
  const hasValidParity = sameAxis
    ? bends.length === 0 || bends.length % 2 === 1
    : bends.length % 2 === 0;

  if (!hasValidParity) {
    return null;
  }

  return {
    bends,
    sourceOffset: Math.round(sourceOffset),
    sourceSide: value.sourceSide,
    targetOffset: Math.round(targetOffset),
    targetSide: value.targetSide,
    version: 2,
  };
}

export function areRelationshipRouteWaypointsEqual(left, right) {
  const normalizedLeft = parseRelationshipRouteWaypoints(left);
  const normalizedRight = parseRelationshipRouteWaypoints(right);

  if (!normalizedLeft && !normalizedRight) {
    return true;
  }

  if (!normalizedLeft || !normalizedRight) {
    return false;
  }

  if (
    normalizedLeft.sourceSide !== normalizedRight.sourceSide ||
    normalizedLeft.targetSide !== normalizedRight.targetSide ||
    normalizedLeft.sourceOffset !== normalizedRight.sourceOffset ||
    normalizedLeft.targetOffset !== normalizedRight.targetOffset ||
    normalizedLeft.bends.length !== normalizedRight.bends.length
  ) {
    return false;
  }

  for (let index = 0; index < normalizedLeft.bends.length; index += 1) {
    if (normalizedLeft.bends[index] !== normalizedRight.bends[index]) {
      return false;
    }
  }

  return true;
}

/**
 * source와 target을 뒤집은 대칭 경로 상태를 만든다.
 * target 쪽 드래그·보정 로직을 source 쪽과 완전히 같은 코드로 처리하기 위해 사용한다.
 */
function reverseRouteState(state) {
  return {
    bends: [...state.bends].reverse(),
    sourceOffset: state.targetOffset,
    sourceSide: state.targetSide,
    targetOffset: state.sourceOffset,
    targetSide: state.sourceSide,
    version: 2,
  };
}

/**
 * 명시적 직각 경로 상태에서 실제 SVG 꼭짓점 배열을 복원한다.
 */
export function buildPointsFromRouteState(state, sourceRect, targetRect, sourceMarkerGap = 0, targetMarkerGap = 0) {
  const sourcePoint = getAnchorPoint(sourceRect, state.sourceSide, state.sourceOffset, sourceMarkerGap);
  const targetPoint = getAnchorPoint(targetRect, state.targetSide, state.targetOffset, targetMarkerGap);
  const sourceIsVertical = isVerticalBorderSide(state.sourceSide);
  const targetIsVertical = isVerticalBorderSide(state.targetSide);

  if (state.bends.length === 0) {
    if (sourceIsVertical === targetIsVertical) {
      const aligned = sourceIsVertical ? sourcePoint.x === targetPoint.x : sourcePoint.y === targetPoint.y;

      if (aligned) {
        return [sourcePoint, targetPoint];
      }

      // 테이블이 축 방향으로 이동해 직선이 어긋난 경우에도 직각 연결을 유지하도록 중간 꺾임을 삽입한다.
      if (sourceIsVertical) {
        const midY = Math.round((sourcePoint.y + targetPoint.y) / 2);
        return [
          sourcePoint,
          { x: sourcePoint.x, y: midY },
          { x: targetPoint.x, y: midY },
          targetPoint,
        ];
      }

      const midX = Math.round((sourcePoint.x + targetPoint.x) / 2);
      return [
        sourcePoint,
        { x: midX, y: sourcePoint.y },
        { x: midX, y: targetPoint.y },
        targetPoint,
      ];
    }

    const corner = sourceIsVertical
      ? { x: sourcePoint.x, y: targetPoint.y }
      : { x: targetPoint.x, y: sourcePoint.y };

    return [sourcePoint, corner, targetPoint];
  }

  const points = [sourcePoint];
  let currentX = sourcePoint.x;
  let currentY = sourcePoint.y;
  let nextBendSetsY = sourceIsVertical;

  for (const bendCoord of state.bends) {
    const rounded = Math.round(bendCoord);

    if (nextBendSetsY) {
      points.push({ x: currentX, y: rounded });
      currentY = rounded;
    } else {
      points.push({ x: rounded, y: currentY });
      currentX = rounded;
    }

    nextBendSetsY = !nextBendSetsY;
  }

  // 마지막 내부 세그먼트와 target 끝 세그먼트가 직각으로 만나는 코너를 추가한다.
  if (targetIsVertical) {
    points.push({ x: targetPoint.x, y: currentY });
  } else {
    points.push({ x: currentX, y: targetPoint.y });
  }

  points.push(targetPoint);

  return points;
}

function getPolylineLength(points) {
  let total = 0;

  for (let index = 0; index < points.length - 1; index += 1) {
    total += Math.abs(points[index + 1].x - points[index].x) + Math.abs(points[index + 1].y - points[index].y);
  }

  return total;
}

function segmentEntersRectInterior(start, end, rect) {
  const epsilon = 1;

  if (start.x === end.x) {
    if (start.x <= rect.left + epsilon || start.x >= rect.right - epsilon) {
      return false;
    }

    const minY = Math.min(start.y, end.y);
    const maxY = Math.max(start.y, end.y);
    return maxY > rect.top + epsilon && minY < rect.bottom - epsilon;
  }

  if (start.y <= rect.top + epsilon || start.y >= rect.bottom - epsilon) {
    return false;
  }

  const minX = Math.min(start.x, end.x);
  const maxX = Math.max(start.x, end.x);
  return maxX > rect.left + epsilon && minX < rect.right - epsilon;
}

function countEndpointRectIntersections(points, sourceRect, targetRect) {
  let count = 0;

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];

    if (segmentEntersRectInterior(start, end, sourceRect)) {
      count += 1;
    }
    if (segmentEntersRectInterior(start, end, targetRect)) {
      count += 1;
    }
  }

  return count;
}

/**
 * 저장된 수동 경로가 없을 때 두 테이블 배치 기준으로
 * 보더 수직 조건을 만족하는 가장 단순하고 짧은 기본 직각 경로를 생성한다.
 */
export function createDefaultOrthogonalRouteState(sourceRect, targetRect, canvasBounds = null) {
  const sourceVerticalRange = getBorderAnchorRange(sourceRect, "left");
  const targetVerticalRange = getBorderAnchorRange(targetRect, "left");
  const verticalOverlapMin = Math.max(sourceVerticalRange.min, targetVerticalRange.min);
  const verticalOverlapMax = Math.min(sourceVerticalRange.max, targetVerticalRange.max);

  if (verticalOverlapMin <= verticalOverlapMax) {
    const sharedY = Math.round((verticalOverlapMin + verticalOverlapMax) / 2);

    if (sourceRect.right + 1 <= targetRect.left) {
      return {
        bends: [],
        sourceOffset: Math.round(sharedY - sourceRect.centerY),
        sourceSide: "right",
        targetOffset: Math.round(sharedY - targetRect.centerY),
        targetSide: "left",
        version: 2,
      };
    }

    if (targetRect.right + 1 <= sourceRect.left) {
      return {
        bends: [],
        sourceOffset: Math.round(sharedY - sourceRect.centerY),
        sourceSide: "left",
        targetOffset: Math.round(sharedY - targetRect.centerY),
        targetSide: "right",
        version: 2,
      };
    }
  }

  const sourceHorizontalRange = getBorderAnchorRange(sourceRect, "top");
  const targetHorizontalRange = getBorderAnchorRange(targetRect, "top");
  const horizontalOverlapMin = Math.max(sourceHorizontalRange.min, targetHorizontalRange.min);
  const horizontalOverlapMax = Math.min(sourceHorizontalRange.max, targetHorizontalRange.max);

  if (horizontalOverlapMin <= horizontalOverlapMax) {
    const sharedX = Math.round((horizontalOverlapMin + horizontalOverlapMax) / 2);

    if (sourceRect.bottom + 1 <= targetRect.top) {
      return {
        bends: [],
        sourceOffset: Math.round(sharedX - sourceRect.centerX),
        sourceSide: "bottom",
        targetOffset: Math.round(sharedX - targetRect.centerX),
        targetSide: "top",
        version: 2,
      };
    }

    if (targetRect.bottom + 1 <= sourceRect.top) {
      return {
        bends: [],
        sourceOffset: Math.round(sharedX - sourceRect.centerX),
        sourceSide: "top",
        targetOffset: Math.round(sharedX - targetRect.centerX),
        targetSide: "bottom",
        version: 2,
      };
    }
  }

  const sides = ["top", "bottom", "left", "right"];
  const candidates = [];

  for (const sourceSide of sides) {
    for (const targetSide of sides) {
      const sourcePoint = getAnchorPoint(sourceRect, sourceSide, 0);
      const targetPoint = getAnchorPoint(targetRect, targetSide, 0);
      const sourceIsVertical = isVerticalBorderSide(sourceSide);
      const targetIsVertical = isVerticalBorderSide(targetSide);

      if (sourceIsVertical !== targetIsVertical) {
        const corner = sourceIsVertical
          ? { x: sourcePoint.x, y: targetPoint.y }
          : { x: targetPoint.x, y: sourcePoint.y };
        const sourceExitCoord = sourceIsVertical ? corner.y : corner.x;
        const targetEntryCoord = targetIsVertical ? corner.y : corner.x;

        if (
          isCoordOutwardOfSide(sourceRect, sourceSide, sourceExitCoord, relationshipEndpointMinStub) &&
          isCoordOutwardOfSide(targetRect, targetSide, targetEntryCoord, relationshipEndpointMinStub)
        ) {
          candidates.push({
            bends: [],
            sourceOffset: 0,
            sourceSide,
            targetOffset: 0,
            targetSide,
            version: 2,
          });
        }
        continue;
      }

      if (sourceSide === getOppositeBorderSide(targetSide)) {
        const sEdge = getBorderEdgeCoord(sourceRect, sourceSide);
        const tEdge = getBorderEdgeCoord(targetRect, targetSide);
        const dir = getOutwardDirection(sourceSide);

        if ((tEdge - sEdge) * dir >= 2) {
          const mid = Math.round((sEdge + tEdge) / 2);
          candidates.push({
            bends: [mid],
            sourceOffset: 0,
            sourceSide,
            targetOffset: 0,
            targetSide,
            version: 2,
          });
        }
        continue;
      }

      if (sourceSide === targetSide) {
        const sEdge = getBorderEdgeCoord(sourceRect, sourceSide);
        const tEdge = getBorderEdgeCoord(targetRect, targetSide);
        const dir = getOutwardDirection(sourceSide);
        const axis = isVerticalBorderSide(sourceSide) ? "y" : "x";
        const rawOuter = dir > 0
          ? Math.round(Math.max(sEdge, tEdge) + 32)
          : Math.round(Math.min(sEdge, tEdge) - 32);
        const outer = clampCoordToCanvasBounds(rawOuter, axis, canvasBounds);

        if (
          isCoordOutwardOfSide(sourceRect, sourceSide, outer, 1) &&
          isCoordOutwardOfSide(targetRect, targetSide, outer, 1)
        ) {
          candidates.push({
            bends: [outer],
            sourceOffset: 0,
            sourceSide,
            targetOffset: 0,
            targetSide,
            version: 2,
          });
        }
      }
    }
  }

  let bestCandidate = null;
  let bestScore = null;

  for (const candidate of candidates) {
    const points = buildPointsFromRouteState(candidate, sourceRect, targetRect);
    const score = [
      isPolylineWithinCanvasBounds(points, canvasBounds) ? 0 : 1,
      countEndpointRectIntersections(points, sourceRect, targetRect),
      points.length - 1,
      getPolylineLength(points),
    ];

    if (!bestScore || compareScoreTuples(score, bestScore) < 0) {
      bestCandidate = candidate;
      bestScore = score;
    }
  }

  return bestCandidate ?? {
    bends: [clampCoordToCanvasBounds(Math.round(Math.max(sourceRect.bottom, targetRect.bottom) + 32), "y", canvasBounds)],
    sourceOffset: 0,
    sourceSide: "bottom",
    targetOffset: 0,
    targetSide: "bottom",
    version: 2,
  };
}

function compareScoreTuples(first, second) {
  for (let index = 0; index < first.length; index += 1) {
    if (first[index] < second[index]) return -1;
    if (first[index] > second[index]) return 1;
  }

  return 0;
}

/**
 * 한쪽 끝점(source 기준)이 테이블 이동·리사이즈 등으로 안쪽을 향하게 되었을 때
 * 보더 외곽 수직 탈출 조건을 복구한다.
 */
function reconcileSourceEnd(state, sourceRect, targetRect, canvasBounds = null) {
  const points = buildPointsFromRouteState(state, sourceRect, targetRect);
  if (points.length < 2) {
    return createDefaultOrthogonalRouteState(sourceRect, targetRect, canvasBounds);
  }

  const sourceIsVertical = isVerticalBorderSide(state.sourceSide);
  const firstInnerPoint = points[1];
  const exitCoord = sourceIsVertical ? firstInnerPoint.y : firstInnerPoint.x;

  if (isCoordOutwardOfSide(sourceRect, state.sourceSide, exitCoord, 1)) {
    return state;
  }

  const oppositeSide = getOppositeBorderSide(state.sourceSide);
  if (
    hasOutwardCanvasSpace(sourceRect, oppositeSide, canvasBounds) &&
    isCoordOutwardOfSide(sourceRect, oppositeSide, exitCoord, 1)
  ) {
    return {
      ...state,
      sourceSide: oppositeSide,
    };
  }

  // 직선(1세그먼트) 상태에서 두 테이블이 교차한 경우 기본 경로로 재계산한다.
  if (points.length === 2 || state.bends.length === 0) {
    return createDefaultOrthogonalRouteState(sourceRect, targetRect, canvasBounds);
  }

  // 첫 번째 내부 꺾임이 테이블 변 안쪽으로 들어온 경우, 다음 점(points[2])이 위치한 옆 변으로 자연스럽게 전환한다.
  const nextPoint = points[2];
  const crossCoord = sourceIsVertical ? nextPoint.x : nextPoint.y;
  const borderRange = getBorderAnchorRange(sourceRect, state.sourceSide);
  const { minSide, maxSide } = getAdjacentSidesForBorder(state.sourceSide);

  if (crossCoord < borderRange.rawMin) {
    const newRange = getBorderAnchorRange(sourceRect, minSide);
    const clampedAlong = Math.round(clamp(exitCoord, newRange.min, newRange.max));
    return {
      ...state,
      bends: state.bends.slice(1),
      sourceOffset: Math.round(clampedAlong - newRange.center),
      sourceSide: minSide,
    };
  }

  if (crossCoord > borderRange.rawMax) {
    const newRange = getBorderAnchorRange(sourceRect, maxSide);
    const clampedAlong = Math.round(clamp(exitCoord, newRange.min, newRange.max));
    return {
      ...state,
      bends: state.bends.slice(1),
      sourceOffset: Math.round(clampedAlong - newRange.center),
      sourceSide: maxSide,
    };
  }

  // 다음 점도 테이블 폭/높이 안에 겹쳐 있다면 최소 스텁만큼 바깥으로 밀어 수직 탈출을 유지한다.
  const nextBends = [...state.bends];
  nextBends[0] = getOutwardStubCoord(sourceRect, state.sourceSide, exitCoord, relationshipEndpointMinStub, canvasBounds);
  return {
    ...state,
    bends: nextBends,
  };
}

/**
 * 중복·길이가 0이 되거나 180도 되돌아가는 불필요한 꺾임을 단순화한다.
 */
function simplifyRouteState(state, sourceRect, targetRect) {
  let current = {
    ...state,
    bends: state.bends.map((bend) => Math.round(bend)),
    sourceOffset: Math.round(state.sourceOffset),
    targetOffset: Math.round(state.targetOffset),
  };

  // 보더 오프셋은 현재 테이블의 유효 범위 안으로 정규화한다.
  const sourceRange = getBorderAnchorRange(sourceRect, current.sourceSide);
  const targetRange = getBorderAnchorRange(targetRect, current.targetSide);
  current.sourceOffset = Math.round(
    clamp(sourceRange.center + current.sourceOffset, sourceRange.min, sourceRange.max) - sourceRange.center,
  );
  current.targetOffset = Math.round(
    clamp(targetRange.center + current.targetOffset, targetRange.min, targetRange.max) - targetRange.center,
  );

  // 3세그먼트 대향 경로에서 양 끝점이 같은 선상에 정렬되면 1세그먼트 직선으로 단순화한다.
  if (
    current.bends.length === 1 &&
    current.sourceSide === getOppositeBorderSide(current.targetSide)
  ) {
    const sPt = getAnchorPoint(sourceRect, current.sourceSide, current.sourceOffset);
    const tPt = getAnchorPoint(targetRect, current.targetSide, current.targetOffset);
    const sIsVert = isVerticalBorderSide(current.sourceSide);
    const aligned = sIsVert ? sPt.x === tPt.x : sPt.y === tPt.y;
    const sEdge = getBorderEdgeCoord(sourceRect, current.sourceSide);
    const tEdge = getBorderEdgeCoord(targetRect, current.targetSide);
    const dir = getOutwardDirection(current.sourceSide);

    if (aligned && (tEdge - sEdge) * dir >= 1) {
      return {
        ...current,
        bends: [],
      };
    }
  }

  // 내부 연속 꺾임이 같은 좌표로 합쳐지거나 양끝 앵커 축과 일치해 길이 0 세그먼트가 생기면 정리한다.
  let changed = true;
  while (changed && current.bends.length >= 2) {
    changed = false;

    const sPt = getAnchorPoint(sourceRect, current.sourceSide, current.sourceOffset);
    const tPt = getAnchorPoint(targetRect, current.targetSide, current.targetOffset);
    const sourceAlong = isVerticalBorderSide(current.sourceSide) ? sPt.x : sPt.y;
    const targetAlong = isVerticalBorderSide(current.targetSide) ? tPt.x : tPt.y;

    if (current.bends[1] === sourceAlong) {
      const candidate = {
        ...current,
        bends: current.bends.slice(2),
      };
      if (routeEndpointsExitOutward(candidate, sourceRect, targetRect)) {
        current = candidate;
        changed = true;
        continue;
      }
    }

    if (current.bends[current.bends.length - 2] === targetAlong) {
      const candidate = {
        ...current,
        bends: current.bends.slice(0, current.bends.length - 2),
      };
      if (routeEndpointsExitOutward(candidate, sourceRect, targetRect)) {
        current = candidate;
        changed = true;
        continue;
      }
    }

    for (let index = 0; index <= current.bends.length - 3; index += 1) {
      if (current.bends[index] === current.bends[index + 2]) {
        const candidate = {
          ...current,
          bends: [...current.bends.slice(0, index + 1), ...current.bends.slice(index + 3)],
        };
        if (routeEndpointsExitOutward(candidate, sourceRect, targetRect)) {
          current = candidate;
          changed = true;
          break;
        }
      }
    }
  }

  return current;
}

function routeEndpointsExitOutward(state, sourceRect, targetRect) {
  const points = buildPointsFromRouteState(state, sourceRect, targetRect);
  if (points.length < 2) {
    return false;
  }

  const sIsVert = isVerticalBorderSide(state.sourceSide);
  const tIsVert = isVerticalBorderSide(state.targetSide);
  const sExitCoord = sIsVert ? points[1].y : points[1].x;
  const tEntryCoord = tIsVert ? points[points.length - 2].y : points[points.length - 2].x;

  return (
    isCoordOutwardOfSide(sourceRect, state.sourceSide, sExitCoord, 1) &&
    isCoordOutwardOfSide(targetRect, state.targetSide, tEntryCoord, 1)
  );
}

/**
 * 저장된 경로를 현재 테이블 좌표·크기에 맞춰 보더 수직 탈출과 단순화 기준에 맞게 보정한다.
 */
export function reconcileRouteState(state, sourceRect, targetRect, canvasBounds = null) {
  const parsed = parseRelationshipRouteWaypoints(state);
  if (!parsed) {
    return createDefaultOrthogonalRouteState(sourceRect, targetRect, canvasBounds);
  }

  let current = simplifyRouteState(clampRouteStateBendsToCanvasBounds(parsed, canvasBounds), sourceRect, targetRect);

  for (let pass = 0; pass < 3; pass += 1) {
    const afterSource = reconcileSourceEnd(current, sourceRect, targetRect, canvasBounds);
    const reversedAfterTarget = reconcileSourceEnd(reverseRouteState(afterSource), targetRect, sourceRect, canvasBounds);
    const afterBoth = simplifyRouteState(
      clampRouteStateBendsToCanvasBounds(reverseRouteState(reversedAfterTarget), canvasBounds),
      sourceRect,
      targetRect,
    );

    if (areRelationshipRouteWaypointsEqual(current, afterBoth)) {
      return afterBoth;
    }

    current = afterBoth;
  }

  return routeEndpointsExitOutward(current, sourceRect, targetRect)
    ? current
    : createDefaultOrthogonalRouteState(sourceRect, targetRect, canvasBounds);
}

/**
 * source 끝 세그먼트(segmentIndex === 0, 전체 2세그먼트 이상)를 드래그할 때의
 * 다음 경로 상태를 계산한다.
 * - 테이블 경계 안쪽: 현재 보더 위를 따라 평행 이동
 * - 테이블 경계 바깥: 인접 보더의 가장 가까운 유효 위치로 전환하고 수직 스텁을 삽입
 */
function dragSourceEndpointSegment(startState, desiredCoord, sourceRect, targetRect, canvasBounds = null) {
  const side = startState.sourceSide;
  const range = getBorderAnchorRange(sourceRect, side);
  const dragAxis = isVerticalBorderSide(side) ? "x" : "y";
  const boundedDesiredCoord = clampCoordToCanvasBounds(desiredCoord, dragAxis, canvasBounds);

  if (boundedDesiredCoord >= range.rawMin && boundedDesiredCoord <= range.rawMax) {
    const clampedAlong = Math.round(clamp(boundedDesiredCoord, range.min, range.max));
    const nextState = {
      ...startState,
      sourceOffset: Math.round(clampedAlong - range.center),
    };

    // 2세그먼트 L자 경로에서 source 끝 세그먼트를 이동해 target 쪽으로 진입한 경우 target도 함께 정합화한다.
    if (nextState.bends.length === 0) {
      return reconcileRouteState(nextState, sourceRect, targetRect, canvasBounds);
    }

    return simplifyRouteState(nextState, sourceRect, targetRect);
  }

  const { minSide, maxSide } = getAdjacentSidesForBorder(side);
  const newSide = boundedDesiredCoord < range.rawMin ? minSide : maxSide;

  // 전환할 인접 보더 바깥에 캔버스 여유 공간이 없으면(예: 테이블이 캔버스 좌/상단 끝에 붙은 경우)
  // 캔버스 밖으로 밀려나지 않도록 현재 보더 유효 끝단에 멈춘다.
  if (!hasOutwardCanvasSpace(sourceRect, newSide, canvasBounds)) {
    const clampedAlong = Math.round(clamp(boundedDesiredCoord, range.min, range.max));
    return simplifyRouteState(
      {
        ...startState,
        sourceOffset: Math.round(clampedAlong - range.center),
      },
      sourceRect,
      targetRect,
    );
  }

  const newRange = getBorderAnchorRange(sourceRect, newSide);

  // 이전 보더와 가장 가까운 모서리 쪽 유효 위치(여백 안쪽)에 수직으로 붙인다.
  const attachNearMin = side === "top" || side === "left";
  const attachAlong = attachNearMin ? newRange.min : newRange.max;
  const newSourceOffset = Math.round(attachAlong - newRange.center);
  const outerCoord = getOutwardStubCoord(sourceRect, newSide, boundedDesiredCoord, relationshipEndpointMinStub, canvasBounds);
  let nextBends = [outerCoord, ...startState.bends];

  // 같은 테이블 주변을 여러 번 감싸 과도하게 꺾이는 것을 방지한다.
  if (nextBends.length > maxRouteBends) {
    nextBends = nextBends.slice(0, maxRouteBends);
  }

  return simplifyRouteState(
    {
      ...startState,
      bends: nextBends,
      sourceOffset: newSourceOffset,
      sourceSide: newSide,
    },
    sourceRect,
    targetRect,
  );
}

/**
 * source 쪽 첫 내부 세그먼트(bends[0])가 source 테이블 경계 안으로 되돌아왔을 때
 * 인접 보더로 언랩(unwrap)하거나 반대쪽 보더로 전환한다.
 */
function adjustSourceAdjacentBend(state, desiredCoord, sourceRect, targetRect, canvasBounds = null) {
  if (state.bends.length === 0) {
    return state;
  }

  const side = state.sourceSide;
  const sourceIsVertical = isVerticalBorderSide(side);
  const axis = sourceIsVertical ? "y" : "x";
  const boundedDesiredCoord = clampCoordToCanvasBounds(desiredCoord, axis, canvasBounds);
  const edge = getBorderEdgeCoord(sourceRect, side);
  const direction = getOutwardDirection(side);

  // 여전히 현재 보더 바깥에 충분한 스텁을 유지하면 그대로 반영한다.
  if ((boundedDesiredCoord - edge) * direction >= relationshipEndpointMinStub) {
    const nextBends = [...state.bends];
    nextBends[0] = boundedDesiredCoord;
    return {
      ...state,
      bends: nextBends,
    };
  }

  // 경계 바로 바깥(0 < 거리 < minStub) 구간은 마커가 꺾임과 겹치지 않도록 최소 스텁(캔버스 경계 내)에 맞춘다.
  if ((boundedDesiredCoord - edge) * direction > 0) {
    const nextBends = [...state.bends];
    nextBends[0] = getOutwardStubCoord(sourceRect, side, boundedDesiredCoord, relationshipEndpointMinStub, canvasBounds);
    return {
      ...state,
      bends: nextBends,
    };
  }

  const oppositeSide = getOppositeBorderSide(side);
  const oppositeEdge = getBorderEdgeCoord(sourceRect, oppositeSide);
  const points = buildPointsFromRouteState(state, sourceRect, targetRect);
  const nextPoint = points[2];

  // 테이블을 완전히 반대편까지 통과해 나간 경우: 반대편 보더 바깥에 캔버스 여유가 있을 때만 전환한다.
  if (
    hasOutwardCanvasSpace(sourceRect, oppositeSide, canvasBounds) &&
    (boundedDesiredCoord - oppositeEdge) * -direction > 0
  ) {
    const nextBends = [...state.bends];
    nextBends[0] = getOutwardStubCoord(sourceRect, oppositeSide, boundedDesiredCoord, relationshipEndpointMinStub, canvasBounds);
    return {
      ...state,
      bends: nextBends,
      sourceSide: oppositeSide,
    };
  }

  // 테이블 폭/높이 안쪽으로 되돌아온 경우: 다음 점(nextPoint)이 테이블 바깥쪽이면 인접 변으로 언랩한다.
  if (nextPoint) {
    const crossCoord = sourceIsVertical ? nextPoint.x : nextPoint.y;
    const crossRange = getBorderAnchorRange(sourceRect, side);
    const { minSide, maxSide } = getAdjacentSidesForBorder(side);

    if (crossCoord < crossRange.rawMin || crossCoord > crossRange.rawMax) {
      const unwrappedSide = crossCoord < crossRange.rawMin ? minSide : maxSide;
      const unwrappedRange = getBorderAnchorRange(sourceRect, unwrappedSide);
      const clampedAlong = Math.round(clamp(boundedDesiredCoord, unwrappedRange.min, unwrappedRange.max));

      return {
        ...state,
        bends: state.bends.slice(1),
        sourceOffset: Math.round(clampedAlong - unwrappedRange.center),
        sourceSide: unwrappedSide,
      };
    }
  }

  // 언랩할 수 없는 위치(다음 점도 테이블 안쪽 범위)라면 최소 스텁을 유지해 테이블 관통을 막는다.
  const nextBends = [...state.bends];
  nextBends[0] = getOutwardStubCoord(sourceRect, side, boundedDesiredCoord, relationshipEndpointMinStub, canvasBounds);
  return {
    ...state,
    bends: nextBends,
  };
}

/**
 * 1세그먼트 직선 경로를 수직 방향으로 드래그할 때
 * 양쪽 테이블 범위에 따라 직선 유지 / L자 / U자로 자연스럽게 전환한다.
 */
function dragSingleSegmentRoute(startState, desiredCoord, sourceRect, targetRect, canvasBounds = null) {
  const dragAxis = isVerticalBorderSide(startState.sourceSide) ? "x" : "y";
  const boundedDesiredCoord = clampCoordToCanvasBounds(desiredCoord, dragAxis, canvasBounds);
  const sourceRange = getBorderAnchorRange(sourceRect, startState.sourceSide);
  const targetRange = getBorderAnchorRange(targetRect, startState.targetSide);
  const sourceInsideRaw = boundedDesiredCoord >= sourceRange.rawMin && boundedDesiredCoord <= sourceRange.rawMax;
  const targetInsideRaw = boundedDesiredCoord >= targetRange.rawMin && boundedDesiredCoord <= targetRange.rawMax;

  if (sourceInsideRaw && targetInsideRaw) {
    const sharedMin = Math.max(sourceRange.min, targetRange.min);
    const sharedMax = Math.min(sourceRange.max, targetRange.max);

    if (sharedMin <= sharedMax) {
      const clamped = Math.round(clamp(boundedDesiredCoord, sharedMin, sharedMax));
      return {
        ...startState,
        sourceOffset: Math.round(clamped - sourceRange.center),
        targetOffset: Math.round(clamped - targetRange.center),
      };
    }
  }

  const { minSide: sourceMinSide, maxSide: sourceMaxSide } = getAdjacentSidesForBorder(startState.sourceSide);
  const { minSide: targetMinSide, maxSide: targetMaxSide } = getAdjacentSidesForBorder(startState.targetSide);

  // 양쪽 모두 테이블 경계 바깥으로 나간 경우: 같은 방향 인접 보더의 3세그먼트 U자로 전환한다.
  if (!sourceInsideRaw && !targetInsideRaw) {
    const nextSourceSide = boundedDesiredCoord < sourceRange.rawMin ? sourceMinSide : sourceMaxSide;
    const nextTargetSide = boundedDesiredCoord < targetRange.rawMin ? targetMinSide : targetMaxSide;

    if (!hasOutwardCanvasSpace(sourceRect, nextSourceSide, canvasBounds) || !hasOutwardCanvasSpace(targetRect, nextTargetSide, canvasBounds)) {
      const sharedMin = Math.max(sourceRange.min, targetRange.min);
      const sharedMax = Math.min(sourceRange.max, targetRange.max);
      const clamped = sharedMin <= sharedMax
        ? Math.round(clamp(boundedDesiredCoord, sharedMin, sharedMax))
        : Math.round(clamp(boundedDesiredCoord, sourceRange.min, sourceRange.max));
      return {
        ...startState,
        sourceOffset: Math.round(clamped - sourceRange.center),
        targetOffset: Math.round(clamped - targetRange.center),
      };
    }

    const nextSourceRange = getBorderAnchorRange(sourceRect, nextSourceSide);
    const nextTargetRange = getBorderAnchorRange(targetRect, nextTargetSide);
    const sourceAttachNearMin = startState.sourceSide === "top" || startState.sourceSide === "left";
    const targetAttachNearMin = startState.targetSide === "top" || startState.targetSide === "left";
    const sourceAlong = sourceAttachNearMin ? nextSourceRange.min : nextSourceRange.max;
    const targetAlong = targetAttachNearMin ? nextTargetRange.min : nextTargetRange.max;
    const sourceOut = getOutwardStubCoord(sourceRect, nextSourceSide, boundedDesiredCoord, relationshipEndpointMinStub, canvasBounds);
    const targetOut = getOutwardStubCoord(targetRect, nextTargetSide, boundedDesiredCoord, relationshipEndpointMinStub, canvasBounds);
    const bendCoord = clampCoordToCanvasBounds(
      getOutwardDirection(nextSourceSide) > 0 ? Math.max(sourceOut, targetOut) : Math.min(sourceOut, targetOut),
      dragAxis,
      canvasBounds,
    );

    return {
      bends: [bendCoord],
      sourceOffset: Math.round(sourceAlong - nextSourceRange.center),
      sourceSide: nextSourceSide,
      targetOffset: Math.round(targetAlong - nextTargetRange.center),
      targetSide: nextTargetSide,
      version: 2,
    };
  }

  // 한쪽만 테이블 경계 바깥으로 나간 경우: 바깥쪽만 인접 보더로 전환해 2세그먼트 L자를 만든다.
  if (!sourceInsideRaw) {
    const nextSourceSide = boundedDesiredCoord < sourceRange.rawMin ? sourceMinSide : sourceMaxSide;
    const nextSourceRange = getBorderAnchorRange(sourceRect, nextSourceSide);
    const sourceAttachNearMin = startState.sourceSide === "top" || startState.sourceSide === "left";
    const sourceAlong = sourceAttachNearMin ? nextSourceRange.min : nextSourceRange.max;
    const clampedTarget = Math.round(clamp(boundedDesiredCoord, targetRange.min, targetRange.max));

    return reconcileRouteState(
      {
        bends: [],
        sourceOffset: Math.round(sourceAlong - nextSourceRange.center),
        sourceSide: nextSourceSide,
        targetOffset: Math.round(clampedTarget - targetRange.center),
        targetSide: startState.targetSide,
        version: 2,
      },
      sourceRect,
      targetRect,
      canvasBounds,
    );
  }

  return reverseRouteState(
    dragSingleSegmentRoute(reverseRouteState(startState), boundedDesiredCoord, targetRect, sourceRect, canvasBounds),
  );
}

/**
 * 선택된 세그먼트 하나를 드래그했을 때의 다음 명시적 직각 경로 상태를 계산한다.
 * 드래그 시작 스냅샷(routeState)과 누적 이동량(delta)만으로 결정론적으로 계산하므로,
 * 드래그 도중 보더 전환으로 세그먼트 수가 바뀌어도 끊김 없이 이어진다.
 */
export function dragOrthogonalRouteSegment({
  canvasBounds = null,
  delta,
  routeState,
  segmentIndex,
  source,
  target,
}) {
  const sourceRect = getTableRect(source);
  const targetRect = getTableRect(target);
  const startState = reconcileRouteState(routeState, sourceRect, targetRect, canvasBounds);
  const points = buildPointsFromRouteState(startState, sourceRect, targetRect);
  const segmentCount = points.length - 1;

  if (!Number.isFinite(delta) || Math.round(delta) === 0 || segmentIndex < 0 || segmentIndex >= segmentCount) {
    return startState;
  }

  const segStart = points[segmentIndex];
  const segEnd = points[segmentIndex + 1];
  const isHorizontal = segStart.y === segEnd.y;
  const startCoord = isHorizontal ? segStart.y : segStart.x;
  const dragAxis = isHorizontal ? "y" : "x";
  const desiredCoord = clampCoordToCanvasBounds(Math.round(startCoord + delta), dragAxis, canvasBounds);

  // 1) 단일 직선(1세그먼트) 드래그
  if (segmentCount === 1) {
    return simplifyRouteState(
      dragSingleSegmentRoute(startState, desiredCoord, sourceRect, targetRect, canvasBounds),
      sourceRect,
      targetRect,
    );
  }

  // 2) source 끝 세그먼트 드래그
  if (segmentIndex === 0) {
    return dragSourceEndpointSegment(startState, desiredCoord, sourceRect, targetRect, canvasBounds);
  }

  // 3) target 끝 세그먼트 드래그 (source 로직의 완전 대칭)
  if (segmentIndex === segmentCount - 1) {
    return reverseRouteState(
      dragSourceEndpointSegment(reverseRouteState(startState), desiredCoord, targetRect, sourceRect, canvasBounds),
    );
  }

  // 4) 내부 세그먼트 드래그
  const bendIndex = segmentIndex - 1;
  const touchesSourceStub = bendIndex === 0;
  const touchesTargetStub = bendIndex === startState.bends.length - 1;
  let nextState = {
    ...startState,
    bends: [...startState.bends],
  };
  nextState.bends[bendIndex] = desiredCoord;

  if (touchesSourceStub && touchesTargetStub) {
    // 3세그먼트의 유일한 중간 세그먼트(bends.length === 1): 양쪽 끝의 언랩·반전 가능성을 순차 확인한다.
    nextState = adjustSourceAdjacentBend(nextState, desiredCoord, sourceRect, targetRect, canvasBounds);

    const remainingTargetIndex = nextState.bends.length - 1;
    if (remainingTargetIndex >= 0) {
      nextState = reverseRouteState(
        adjustSourceAdjacentBend(reverseRouteState(nextState), desiredCoord, targetRect, sourceRect, canvasBounds),
      );
    } else {
      // source가 언랩되어 2세그먼트가 된 직후: target도 같은 desiredCoord로 직선 연결 가능한지 먼저 확인한다.
      const sourceIsVert = isVerticalBorderSide(nextState.sourceSide);
      const targetIsVert = isVerticalBorderSide(nextState.targetSide);

      if (sourceIsVert !== targetIsVert) {
        const sPt = getAnchorPoint(sourceRect, nextState.sourceSide, nextState.sourceOffset);
        if (!sourceIsVert && desiredCoord >= targetRect.top && desiredCoord <= targetRect.bottom) {
          if (sPt.x < targetRect.left || sPt.x > targetRect.right) {
            const unwrappedTargetSide = sPt.x < targetRect.left ? "left" : "right";
            const unwrappedTargetRange = getBorderAnchorRange(targetRect, unwrappedTargetSide);
            const sourceRange = getBorderAnchorRange(sourceRect, nextState.sourceSide);
            const sharedMin = Math.max(sourceRange.min, unwrappedTargetRange.min);
            const sharedMax = Math.min(sourceRange.max, unwrappedTargetRange.max);
            const alignedY = sharedMin <= sharedMax
              ? Math.round(clamp(desiredCoord, sharedMin, sharedMax))
              : Math.round(clamp(desiredCoord, unwrappedTargetRange.min, unwrappedTargetRange.max));
            nextState = {
              ...nextState,
              bends: [],
              sourceOffset: Math.round(alignedY - sourceRange.center),
              targetOffset: Math.round(alignedY - unwrappedTargetRange.center),
              targetSide: unwrappedTargetSide,
            };
          }
        } else if (sourceIsVert && desiredCoord >= targetRect.left && desiredCoord <= targetRect.right) {
          if (sPt.y < targetRect.top || sPt.y > targetRect.bottom) {
            const unwrappedTargetSide = sPt.y < targetRect.top ? "top" : "bottom";
            const unwrappedTargetRange = getBorderAnchorRange(targetRect, unwrappedTargetSide);
            const sourceRange = getBorderAnchorRange(sourceRect, nextState.sourceSide);
            const sharedMin = Math.max(sourceRange.min, unwrappedTargetRange.min);
            const sharedMax = Math.min(sourceRange.max, unwrappedTargetRange.max);
            const alignedX = sharedMin <= sharedMax
              ? Math.round(clamp(desiredCoord, sharedMin, sharedMax))
              : Math.round(clamp(desiredCoord, unwrappedTargetRange.min, unwrappedTargetRange.max));
            nextState = {
              ...nextState,
              bends: [],
              sourceOffset: Math.round(alignedX - sourceRange.center),
              targetOffset: Math.round(alignedX - unwrappedTargetRange.center),
              targetSide: unwrappedTargetSide,
            };
          }
        }
      }

      nextState = reconcileRouteState(nextState, sourceRect, targetRect, canvasBounds);
    }

    return simplifyRouteState(nextState, sourceRect, targetRect);
  }

  if (touchesSourceStub) {
    nextState = adjustSourceAdjacentBend(nextState, desiredCoord, sourceRect, targetRect, canvasBounds);
  } else if (touchesTargetStub) {
    nextState = reverseRouteState(
      adjustSourceAdjacentBend(reverseRouteState(nextState), desiredCoord, targetRect, sourceRect, canvasBounds),
    );
  }

  return simplifyRouteState(nextState, sourceRect, targetRect);
}

/**
 * 꼭짓점 배열(레거시 오프셋으로 계산된 경로 등)을 명시적 직각 경로 상태로 변환한다.
 * 기존 DB에 저장된 6개 오프셋 관계선이 새 모델로 무중단 이행될 수 있도록 사용한다.
 */
export function convertPointsToRouteState(points, sourceRect, targetRect, canvasBounds = null) {
  if (!Array.isArray(points) || points.length < 2) {
    return createDefaultOrthogonalRouteState(sourceRect, targetRect, canvasBounds);
  }

  // 연속 중복점과 일직선 중간점을 먼저 정리한다.
  const cleaned = [];
  for (const point of points) {
    const rounded = { x: Math.round(point.x), y: Math.round(point.y) };
    const prev = cleaned.at(-1);
    if (prev && prev.x === rounded.x && prev.y === rounded.y) {
      continue;
    }

    const prevPrev = cleaned.at(-2);
    if (
      prev &&
      prevPrev &&
      ((prevPrev.x === prev.x && prev.x === rounded.x) || (prevPrev.y === prev.y && prev.y === rounded.y))
    ) {
      cleaned[cleaned.length - 1] = rounded;
      continue;
    }

    cleaned.push(rounded);
  }

  if (cleaned.length < 2) {
    return createDefaultOrthogonalRouteState(sourceRect, targetRect, canvasBounds);
  }

  const sourceSide = inferEndpointSideFromSegment(cleaned[0], cleaned[1], sourceRect);
  const targetSide = inferEndpointSideFromSegment(cleaned[cleaned.length - 1], cleaned[cleaned.length - 2], targetRect);
  const sourceRange = getBorderAnchorRange(sourceRect, sourceSide);
  const targetRange = getBorderAnchorRange(targetRect, targetSide);
  const sourceAlong = isVerticalBorderSide(sourceSide) ? cleaned[0].x : cleaned[0].y;
  const targetAlong = isVerticalBorderSide(targetSide)
    ? cleaned[cleaned.length - 1].x
    : cleaned[cleaned.length - 1].y;
  const sourceOffset = Math.round(clamp(sourceAlong, sourceRange.min, sourceRange.max) - sourceRange.center);
  const targetOffset = Math.round(clamp(targetAlong, targetRange.min, targetRange.max) - targetRange.center);

  // 내부 세그먼트(1 .. segmentCount - 2)의 고정 축 좌표를 bends로 추출한다.
  const bends = [];
  const segmentCount = cleaned.length - 1;
  for (let segIdx = 1; segIdx <= segmentCount - 2; segIdx += 1) {
    const start = cleaned[segIdx];
    const end = cleaned[segIdx + 1];
    bends.push(start.y === end.y ? start.y : start.x);
  }

  const candidate = {
    bends,
    sourceOffset,
    sourceSide,
    targetOffset,
    targetSide,
    version: 2,
  };

  if (!parseRelationshipRouteWaypoints(candidate)) {
    return createDefaultOrthogonalRouteState(sourceRect, targetRect, canvasBounds);
  }

  return reconcileRouteState(candidate, sourceRect, targetRect, canvasBounds);
}

function inferEndpointSideFromSegment(endpoint, adjacentPoint, rect) {
  const isVerticalExit = endpoint.x === adjacentPoint.x;

  if (isVerticalExit) {
    const distTop = Math.abs(endpoint.y - rect.top);
    const distBottom = Math.abs(endpoint.y - rect.bottom);
    if (distTop !== distBottom) {
      return distTop < distBottom ? "top" : "bottom";
    }
    return adjacentPoint.y <= endpoint.y ? "top" : "bottom";
  }

  const distLeft = Math.abs(endpoint.x - rect.left);
  const distRight = Math.abs(endpoint.x - rect.right);
  if (distLeft !== distRight) {
    return distLeft < distRight ? "left" : "right";
  }
  return adjacentPoint.x <= endpoint.x ? "left" : "right";
}

/**
 * 명시적 직각 경로 상태를 SVG pathD 및 드래그 가능한 세그먼트 메타데이터로 변환한다.
 */
export function buildRenderedOrthogonalRoute({
  canvasBounds = null,
  routeState,
  source,
  sourceMarkerGap = 0,
  target,
  targetMarkerGap = 0,
}) {
  const sourceRect = getTableRect(source);
  const targetRect = getTableRect(target);
  const resolvedState = reconcileRouteState(routeState, sourceRect, targetRect, canvasBounds);
  const points = buildPointsFromRouteState(resolvedState, sourceRect, targetRect, sourceMarkerGap, targetMarkerGap);
  const segments = [];

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];

    if (start.x === end.x && start.y === end.y) {
      continue;
    }

    const orientation = start.y === end.y ? "horizontal" : "vertical";
    const dragAxis = orientation === "horizontal" ? "y" : "x";
    const dragOffsetKey =
      index === 0
        ? "sourceY"
        : index === points.length - 2
          ? orientation === "horizontal"
            ? "targetY"
            : "targetX"
          : orientation === "horizontal"
            ? "y"
            : "x";

    segments.push({
      dragAxis,
      dragOffsetKey,
      draggable: true,
      id: `segment-${segments.length}`,
      orientation,
      x1: start.x,
      x2: end.x,
      y1: start.y,
      y2: end.y,
    });
  }

  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const middlePoint = points[Math.floor(points.length / 2)] ?? firstPoint;
  const pathCommands = [`M ${firstPoint.x} ${firstPoint.y}`];

  for (let index = 1; index < points.length; index += 1) {
    pathCommands.push(`L ${points[index].x} ${points[index].y}`);
  }

  return {
    bendX: middlePoint.x,
    bendY: middlePoint.y,
    labelX: middlePoint.x,
    labelY: middlePoint.y,
    pathD: pathCommands.join(" "),
    routeSegments: segments,
    routeState: resolvedState,
    sourceX: firstPoint.x,
    sourceY: firstPoint.y,
    targetX: lastPoint.x,
    targetY: lastPoint.y,
  };
}
