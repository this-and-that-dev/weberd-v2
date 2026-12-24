import {
  areRelationshipRouteWaypointsEqual,
  buildRenderedOrthogonalRoute,
  convertPointsToRouteState,
  createDefaultOrthogonalRouteState,
  dragOrthogonalRouteSegment,
  getTableRect,
  parseRelationshipRouteWaypoints,
  relationshipBorderCornerInset,
  relationshipCanvasMinCoord,
  relationshipEndpointMinStub,
} from "./canvas/orthogonal-relationship-route.mjs";

export {
  areRelationshipRouteWaypointsEqual,
  parseRelationshipRouteWaypoints,
  relationshipBorderCornerInset,
  relationshipCanvasMinCoord,
  relationshipEndpointMinStub,
};

export const minCanvasZoom = 0.25;
export const maxCanvasZoom = 2;
export const canvasZoomStep = 0.2;
export const tableNodeWidth = 260;
export const tableNodeHeight = 92;
export const minTableNodeWidth = 220;
export const minTableNodeHeight = 120;
export const maxTableNodeWidth = 520;
export const maxTableNodeHeight = 520;
export const miniMapPadding = 20;
export const defaultMiniMapWidth = 144;
export const defaultMiniMapHeight = 90;
export const minMiniMapWidth = 112;
export const minMiniMapHeight = 72;
export const maxMiniMapWidth = 300;
export const maxMiniMapHeight = 196;
export const relationshipMarkerGap = 14;
export const relationshipLabelOffset = 18;
export const relationshipLabelOffsetThreshold = 120;
export const relationshipLabelCompactThreshold = 80;
export const tableHeaderHeight = 54;
export const tableColumnRowHeight = 29.5;
export const tableFooterRowHeight = 28;
export const minimumVisibleTableColumnCount = 3;

export function getNextCanvasZoom(currentZoom, delta) {
  return Math.min(maxCanvasZoom, Math.max(minCanvasZoom, Math.round((currentZoom + delta) * 10) / 10));
}

export function getMiniMapBounds(positions) {
  if (positions.length === 0) {
    return {
      height: 1,
      maxX: 1,
      maxY: 1,
      minX: 0,
      minY: 0,
      width: 1,
    };
  }

  const minX = Math.min(...positions.map((position) => position.x)) - miniMapPadding;
  const minY = Math.min(...positions.map((position) => position.y)) - miniMapPadding;
  const maxX = Math.max(...positions.map((position) => position.x + (position.width ?? tableNodeWidth))) + miniMapPadding;
  const maxY = Math.max(...positions.map((position) => position.y + (position.height ?? tableNodeHeight))) + miniMapPadding;

  return {
    height: Math.max(1, maxY - minY),
    maxX,
    maxY,
    minX,
    minY,
    width: Math.max(1, maxX - minX),
  };
}

export function getMiniMapContentBounds({ canvasScale = 1, scrollHeight, scrollWidth }) {
  const scale = Math.max(canvasScale, minCanvasZoom);
  const width = Math.max(1, scrollWidth / scale);
  const height = Math.max(1, scrollHeight / scale);

  return {
    height,
    maxX: width,
    maxY: height,
    minX: 0,
    minY: 0,
    width,
  };
}

export function getResponsiveMiniMapSize(isMobileViewport) {
  return isMobileViewport
    ? {
        height: minMiniMapHeight,
        width: minMiniMapWidth,
      }
    : {
        height: defaultMiniMapHeight,
        width: defaultMiniMapWidth,
      };
}

export function getRelationshipLinePoints({ source, sourceMarkerGap = 0, target, targetMarkerGap = 0 }) {
  const sourceHeight = source.height ?? tableNodeHeight;
  const targetHeight = target.height ?? tableNodeHeight;
  const sourceWidth = source.width ?? tableNodeWidth;
  const targetWidth = target.width ?? tableNodeWidth;
  const sourceCenter = {
    x: source.x + sourceWidth / 2,
    y: source.y + sourceHeight / 2,
  };
  const targetCenter = {
    x: target.x + targetWidth / 2,
    y: target.y + targetHeight / 2,
  };
  const deltaX = targetCenter.x - sourceCenter.x;
  const deltaY = targetCenter.y - sourceCenter.y;

  function edgePoint(center, towardX, towardY, width, height) {
    if (towardX === 0 && towardY === 0) {
      return center;
    }

    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const scale = Math.min(
      towardX === 0 ? Number.POSITIVE_INFINITY : halfWidth / Math.abs(towardX),
      towardY === 0 ? Number.POSITIVE_INFINITY : halfHeight / Math.abs(towardY),
    );

    return {
      x: Math.round(center.x + towardX * scale),
      y: Math.round(center.y + towardY * scale),
    };
  }

  const sourceEdgePoint = edgePoint(sourceCenter, deltaX, deltaY, sourceWidth, sourceHeight);
  const targetEdgePoint = edgePoint(targetCenter, -deltaX, -deltaY, targetWidth, targetHeight);
  const distance = Math.hypot(deltaX, deltaY) || 1;
  const unitX = deltaX / distance;
  const unitY = deltaY / distance;
  const sourcePoint = {
    x: Math.round(sourceEdgePoint.x + unitX * sourceMarkerGap),
    y: Math.round(sourceEdgePoint.y + unitY * sourceMarkerGap),
  };
  const targetPoint = {
    x: Math.round(targetEdgePoint.x - unitX * targetMarkerGap),
    y: Math.round(targetEdgePoint.y - unitY * targetMarkerGap),
  };
  const lineDeltaX = targetPoint.x - sourcePoint.x;
  const lineDeltaY = targetPoint.y - sourcePoint.y;
  const lineDistance = Math.hypot(lineDeltaX, lineDeltaY) || 1;
  const shouldOffsetLabel = lineDistance < relationshipLabelOffsetThreshold;
  const labelIsCompact = lineDistance < relationshipLabelCompactThreshold;
  const normalX = -lineDeltaY / lineDistance;
  const normalY = lineDeltaX / lineDistance;
  const labelOffset = shouldOffsetLabel ? relationshipLabelOffset : 0;
  const labelHeight = labelIsCompact ? 20 : 22;
  const labelWidth = labelIsCompact ? 34 : 42;

  return {
    sourceX: sourcePoint.x,
    sourceY: sourcePoint.y,
    targetX: targetPoint.x,
    targetY: targetPoint.y,
    labelX: Math.round((sourcePoint.x + targetPoint.x) / 2 + normalX * labelOffset),
    labelY: Math.round((sourcePoint.y + targetPoint.y) / 2 + normalY * labelOffset),
    labelHeight,
    labelRadius: labelHeight / 2,
    labelWidth,
    labelFontSize: labelIsCompact ? 10 : 11,
    labelIsCompact,
  };
}

function normalizeRelationshipRouteOffset(bendOffset = 0) {
  const waypoints =
    typeof bendOffset === "object" && bendOffset !== null
      ? parseRelationshipRouteWaypoints(bendOffset.waypoints)
      : null;

  return {
    sourceY: typeof bendOffset === "number" ? 0 : (bendOffset?.sourceY ?? 0),
    targetX: typeof bendOffset === "number" ? 0 : (bendOffset?.targetX ?? 0),
    targetY: typeof bendOffset === "number" ? 0 : (bendOffset?.targetY ?? 0),
    targetCornerY: typeof bendOffset === "number" ? 0 : (bendOffset?.targetCornerY ?? 0),
    waypoints,
    x: typeof bendOffset === "number" ? bendOffset : (bendOffset?.x ?? 0),
    y: typeof bendOffset === "number" ? 0 : (bendOffset?.y ?? 0),
  };
}

function hasNonZeroLegacyOffset(offset) {
  return (
    offset.x !== 0 ||
    offset.y !== 0 ||
    offset.sourceY !== 0 ||
    offset.targetX !== 0 ||
    offset.targetY !== 0 ||
    offset.targetCornerY !== 0
  );
}

/**
 * routeWaypoints가 아직 없는 기존 DB 레코드(6개 레거시 오프셋)의 대략적 경로를 복원해
 * 명시적 직각 경로 상태(v2)로 1회 변환하기 위한 호환 헬퍼.
 */
function computeLegacyOrthogonalPoints(offset, sourceRect, targetRect) {
  const sourceEndpointOffset = offset.sourceY;
  const targetEndpointOffset = offset.targetX;
  const targetEndpointOffsetY = offset.targetY;
  const targetCornerOffsetY = offset.targetCornerY;

  let sourceAnchor = getLegacyAnchorForSide({
    offset: sourceEndpointOffset,
    rect: sourceRect,
    side: getLegacyBoxSideFacingPoint(sourceRect, { x: targetRect.centerX, y: targetRect.centerY }),
  });
  let targetAnchor = getLegacyAnchorForSide({
    offset: targetEndpointOffset,
    rect: targetRect,
    side: getLegacyBoxSideFacingPoint(targetRect, { x: sourceRect.centerX, y: sourceRect.centerY }),
  });
  let bendX = Math.round((sourceAnchor.x + targetAnchor.x) / 2 + offset.x);
  let bendY = Math.round((sourceAnchor.y + targetAnchor.y) / 2 + offset.y);

  for (let pass = 0; pass < 2; pass += 1) {
    sourceAnchor = getLegacyAnchorForSide({
      offset: sourceEndpointOffset,
      rect: sourceRect,
      routePoint: { x: bendX, y: bendY },
      side: getLegacyEndpointSideFacingRoute(sourceRect, { x: bendX, y: bendY }, targetRect, sourceEndpointOffset),
    });
    targetAnchor = getLegacyAnchorForSide({
      offset: targetEndpointOffset,
      rect: targetRect,
      routePoint: { x: bendX, y: bendY },
      side: getLegacyEndpointSideFacingRoute(targetRect, { x: bendX, y: bendY }, sourceRect, targetEndpointOffset),
      sideOffset: pass === 1 ? targetEndpointOffsetY : undefined,
    });
    bendX = Math.round((sourceAnchor.x + targetAnchor.x) / 2 + offset.x);
    bendY = Math.round((sourceAnchor.y + targetAnchor.y) / 2 + offset.y);
    bendX = getLegacyEndpointAdjustedBendX(bendX, sourceAnchor, sourceRect, sourceEndpointOffset);
    bendX = getLegacyEndpointAdjustedBendX(bendX, targetAnchor, targetRect, targetEndpointOffset);
  }

  targetAnchor = getLegacyAnchorForSide({
    offset: targetEndpointOffset,
    rect: targetRect,
    routePoint: { x: bendX, y: bendY },
    side: getLegacyEndpointSideFacingRoute(targetRect, { x: bendX, y: bendY }, sourceRect, targetEndpointOffset),
    sideOffset: targetEndpointOffsetY,
  });

  const targetCornerY =
    targetAnchor.axis === "horizontal" && targetAnchor.overflowX != null
      ? Math.round(targetAnchor.y + targetCornerOffsetY)
      : null;
  const sourceNextOrientation = sourceAnchor.axis === "vertical" ? "horizontal" : "vertical";
  const targetPreviousOrientation = targetAnchor.axis === "vertical" ? "horizontal" : "vertical";
  const sourceOverflowsHorizontally = sourceAnchor.overflowX != null;
  const targetOverflowsHorizontally = targetAnchor.overflowX != null;

  if (sourceOverflowsHorizontally || targetOverflowsHorizontally) {
    return [
      sourceAnchor,
      ...(sourceOverflowsHorizontally
        ? [
            { x: sourceAnchor.overflowX, y: sourceAnchor.y },
            { x: sourceAnchor.overflowX, y: bendY },
          ]
        : sourceNextOrientation === "horizontal"
          ? [{ x: sourceAnchor.x, y: bendY }]
          : [
              { x: bendX, y: sourceAnchor.y },
              { x: bendX, y: bendY },
            ]),
      ...(targetOverflowsHorizontally
        ? [
            { x: targetAnchor.overflowX, y: bendY },
            { x: targetAnchor.overflowX, y: targetCornerY ?? targetAnchor.y },
            { x: targetAnchor.x, y: targetCornerY ?? targetAnchor.y },
          ]
        : targetPreviousOrientation === "horizontal"
          ? [{ x: targetAnchor.x, y: bendY }]
          : [
              { x: bendX, y: bendY },
              { x: bendX, y: targetAnchor.y },
            ]),
      targetAnchor,
    ];
  }

  if (sourceNextOrientation === "horizontal" && targetPreviousOrientation === "horizontal") {
    return [sourceAnchor, { x: sourceAnchor.x, y: bendY }, { x: targetAnchor.x, y: bendY }, targetAnchor];
  }

  if (sourceNextOrientation === "vertical" && targetPreviousOrientation === "vertical") {
    return [sourceAnchor, { x: bendX, y: sourceAnchor.y }, { x: bendX, y: targetAnchor.y }, targetAnchor];
  }

  if (sourceNextOrientation === "horizontal") {
    return [
      sourceAnchor,
      { x: bendX, y: sourceAnchor.y },
      { x: bendX, y: bendY },
      { x: targetAnchor.x, y: bendY },
      targetAnchor,
    ];
  }

  return [
    sourceAnchor,
    { x: sourceAnchor.x, y: bendY },
    { x: bendX, y: bendY },
    { x: bendX, y: targetAnchor.y },
    targetAnchor,
  ];
}

function getLegacyBoxSideFacingPoint(rect, point) {
  const outsideDistances = [
    point.x < rect.left ? { side: "left", distance: rect.left - point.x } : null,
    point.x > rect.right ? { side: "right", distance: point.x - rect.right } : null,
    point.y < rect.top ? { side: "top", distance: rect.top - point.y } : null,
    point.y > rect.bottom ? { side: "bottom", distance: point.y - rect.bottom } : null,
  ].filter(Boolean);

  if (outsideDistances.length > 0) {
    outsideDistances.sort((first, second) => first.distance - second.distance);
    return outsideDistances[0].side;
  }

  const deltaX = point.x - rect.centerX;
  const deltaY = point.y - rect.centerY;

  if (Math.abs(deltaX) >= Math.abs(deltaY)) {
    return deltaX >= 0 ? "right" : "left";
  }

  return deltaY >= 0 ? "bottom" : "top";
}

function getLegacyEndpointSideFacingRoute(rect, routePoint, oppositeRect, offset = 0) {
  const desiredEndpointX = rect.centerX + offset;

  if (desiredEndpointX < rect.left) return "left";
  if (desiredEndpointX > rect.right) return "right";
  if (routePoint.y < rect.top) return "top";
  if (routePoint.y > rect.bottom) return "bottom";
  if (routePoint.x < rect.left) return "left";
  if (routePoint.x > rect.right) return "right";
  if (oppositeRect.centerX < rect.left) return "left";
  if (oppositeRect.centerX > rect.right) return "right";
  if (oppositeRect.centerY < rect.top) return "top";
  if (oppositeRect.centerY > rect.bottom) return "bottom";

  return getLegacyBoxSideFacingPoint(rect, routePoint);
}

function getLegacyEndpointAdjustedBendX(bendX, anchor, rect, offset) {
  const desiredEndpointX = rect.centerX + offset;
  const roundedEndpointX = Math.round(desiredEndpointX);

  if (anchor.side === "left" && desiredEndpointX < rect.left) {
    return Math.min(bendX, roundedEndpointX);
  }

  if (anchor.side === "right" && desiredEndpointX > rect.right) {
    return Math.max(bendX, roundedEndpointX);
  }

  return bendX;
}

function getLegacyAnchorForSide({ offset, rect, routePoint, side, sideOffset }) {
  if (side === "left" || side === "right") {
    const desiredEndpointX = rect.centerX + offset;
    const overflowX =
      desiredEndpointX < rect.left || desiredEndpointX > rect.right ? Math.round(desiredEndpointX) : null;
    const alongSideOffset = sideOffset ?? (overflowX == null ? offset : 0);

    return {
      axis: "horizontal",
      overflowX,
      side,
      x: Math.round(side === "right" ? rect.right : rect.left),
      y: Math.round(clamp((routePoint?.y ?? rect.centerY) + alongSideOffset, rect.top, rect.bottom)),
    };
  }

  return {
    axis: "vertical",
    side,
    x: Math.round(clamp(rect.centerX + offset, rect.left, rect.right)),
    y: Math.round(side === "bottom" ? rect.bottom : rect.top),
  };
}

function resolveRouteStateForInput({ bendOffset = 0, canvasBounds = null, source, target }) {
  const normalized = normalizeRelationshipRouteOffset(bendOffset);
  const sourceRect = getTableRect(source);
  const targetRect = getTableRect(target);

  if (normalized.waypoints) {
    return normalized.waypoints;
  }

  if (!hasNonZeroLegacyOffset(normalized)) {
    return createDefaultOrthogonalRouteState(sourceRect, targetRect, canvasBounds);
  }

  const legacyPoints = computeLegacyOrthogonalPoints(normalized, sourceRect, targetRect);
  return convertPointsToRouteState(legacyPoints, sourceRect, targetRect, canvasBounds);
}

/**
 * @param {{
 *   bendOffset?: number | {
 *     sourceY?: number,
 *     targetX?: number,
 *     targetY?: number,
 *     targetCornerY?: number,
 *     waypoints?: import("./canvas/orthogonal-relationship-route.d.ts").RelationshipRouteWaypoints | null,
 *     x?: number,
 *     y?: number,
 *   },
 *   canvasBounds?: import("./canvas/orthogonal-relationship-route.d.ts").RouteCanvasBounds | null,
 *   source: { height?: number, width?: number, x: number, y: number },
 *   sourceMarkerGap?: number,
 *   target: { height?: number, width?: number, x: number, y: number },
 *   targetMarkerGap?: number,
 * }} input
 */
export function getOrthogonalRelationshipRoute({
  bendOffset = 0,
  canvasBounds = null,
  source,
  sourceMarkerGap = 0,
  target,
  targetMarkerGap = 0,
}) {
  const routeState = resolveRouteStateForInput({ bendOffset, canvasBounds, source, target });
  const rendered = buildRenderedOrthogonalRoute({
    canvasBounds,
    routeState,
    source,
    sourceMarkerGap,
    target,
    targetMarkerGap,
  });

  return {
    ...rendered,
    labelFontSize: 11,
    labelHeight: 22,
    labelIsCompact: false,
    labelRadius: 11,
    labelWidth: 42,
  };
}

function parseSegmentIndex(segmentId) {
  const match = /^segment-(\d+)$/.exec(String(segmentId ?? ""));
  return match ? Number(match[1]) : -1;
}

/**
 * 선택된 세그먼트의 드래그 이동량(delta)을 명시적 직각 경로 상태(waypoints)로 반영한다.
 * @param {{
 *   bendOffset?: number | {
 *     sourceY?: number,
 *     targetX?: number,
 *     targetY?: number,
 *     targetCornerY?: number,
 *     waypoints?: import("./canvas/orthogonal-relationship-route.d.ts").RelationshipRouteWaypoints | null,
 *     x?: number,
 *     y?: number,
 *   },
 *   canvasBounds?: import("./canvas/orthogonal-relationship-route.d.ts").RouteCanvasBounds | null,
 *   delta: number,
 *   dragOffsetKey?: string,
 *   dragOffsetKeys?: string[],
 *   orientation?: "horizontal" | "vertical",
 *   segmentId: string,
 *   source: { height?: number, width?: number, x: number, y: number },
 *   startCoordinate?: number,
 *   target: { height?: number, width?: number, x: number, y: number },
 * }} input
 */
export function getNextRelationshipRouteOffsetForSegmentDrag({
  bendOffset = 0,
  canvasBounds = null,
  delta,
  segmentId,
  source,
  target,
}) {
  const baseOffset = normalizeRelationshipRouteOffset(bendOffset);
  const startRoute = getOrthogonalRelationshipRoute({
    bendOffset: baseOffset,
    canvasBounds,
    source,
    target,
  });
  const segmentIndex = parseSegmentIndex(segmentId);
  const nextWaypoints = dragOrthogonalRouteSegment({
    canvasBounds,
    delta,
    routeState: startRoute.routeState,
    segmentIndex,
    source,
    target,
  });

  return {
    sourceY: Math.round(baseOffset.sourceY),
    targetCornerY: Math.round(baseOffset.targetCornerY),
    targetX: Math.round(baseOffset.targetX),
    targetY: Math.round(baseOffset.targetY),
    waypoints: nextWaypoints,
    x: Math.round(baseOffset.x),
    y: Math.round(baseOffset.y),
  };
}

export function getRelationshipRouteHandleSegments(routeSegments) {
  return [...routeSegments].sort((first, second) => {
    if (first.orientation === second.orientation) {
      return 0;
    }

    return first.orientation === "horizontal" ? -1 : 1;
  });
}

export function getVisibleTableColumnCount({
  columnCount,
  footerRowHeight = tableFooterRowHeight,
  headerHeight = tableHeaderHeight,
  nodeHeight,
  rowHeight = tableColumnRowHeight,
}) {
  if (columnCount <= 0) {
    return 0;
  }

  const availableHeight = Math.max(0, nodeHeight - headerHeight);
  const visibleWithoutFooter = Math.floor(availableHeight / rowHeight);

  if (visibleWithoutFooter >= columnCount) {
    return columnCount;
  }

  const visibleWithFooter = Math.floor(Math.max(0, availableHeight - footerRowHeight) / rowHeight);

  return Math.max(0, Math.min(columnCount - 1, visibleWithFooter));
}

export function getMinimumTableNodeHeight({
  columnCount,
  footerRowHeight = tableFooterRowHeight,
  headerHeight = tableHeaderHeight,
  minHeight = minTableNodeHeight,
  minimumVisibleColumnCount = minimumVisibleTableColumnCount,
  rowHeight = tableColumnRowHeight,
}) {
  if (columnCount <= minimumVisibleColumnCount) {
    return minHeight;
  }

  return Math.max(
    minHeight,
    Math.ceil(headerHeight + minimumVisibleColumnCount * rowHeight + footerRowHeight),
  );
}

export function getFullTableNodeHeight({
  columnCount,
  emptyStateHeight = 44,
  headerHeight = tableHeaderHeight,
  rowHeight = tableColumnRowHeight,
}) {
  if (columnCount <= 0) {
    return headerHeight + emptyStateHeight;
  }

  return headerHeight + columnCount * rowHeight;
}

export function getMaximumTableNodeHeight({
  columnCount,
  maxHeight = maxTableNodeHeight,
  ...heightOptions
}) {
  return Math.max(maxHeight, getFullTableNodeHeight({ columnCount, ...heightOptions }));
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function getMiniMapViewportRect({
  bounds,
  canvasScale = 1,
  clientHeight,
  clientWidth,
  miniMapHeight,
  miniMapWidth,
  scrollHeight,
  scrollLeft,
  scrollTop,
  scrollWidth,
}) {
  if (bounds) {
    const miniMapScale = Math.min(miniMapWidth / bounds.width, miniMapHeight / bounds.height);
    const maxScrollLeft = Math.max(0, scrollWidth - clientWidth);
    const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
    const viewportWidth = maxScrollLeft === 0
      ? miniMapWidth
      : clamp((clientWidth / canvasScale) * miniMapScale, 12, miniMapWidth);
    const viewportHeight = maxScrollTop === 0
      ? miniMapHeight
      : clamp((clientHeight / canvasScale) * miniMapScale, 12, miniMapHeight);
    const maxX = Math.max(0, miniMapWidth - viewportWidth);
    const maxY = Math.max(0, miniMapHeight - viewportHeight);

    return {
      height: viewportHeight,
      width: viewportWidth,
      x: maxScrollLeft === 0 ? 0 : clamp(((scrollLeft / canvasScale) - bounds.minX) * miniMapScale, 0, maxX),
      y: maxScrollTop === 0 ? 0 : clamp(((scrollTop / canvasScale) - bounds.minY) * miniMapScale, 0, maxY),
    };
  }

  const viewportWidth = clamp((clientWidth / Math.max(clientWidth, scrollWidth)) * miniMapWidth, 12, miniMapWidth);
  const viewportHeight = clamp((clientHeight / Math.max(clientHeight, scrollHeight)) * miniMapHeight, 12, miniMapHeight);
  const maxScrollLeft = Math.max(0, scrollWidth - clientWidth);
  const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
  const maxX = Math.max(0, miniMapWidth - viewportWidth);
  const maxY = Math.max(0, miniMapHeight - viewportHeight);

  return {
    height: viewportHeight,
    width: viewportWidth,
    x: maxScrollLeft === 0 ? 0 : clamp((scrollLeft / maxScrollLeft) * maxX, 0, maxX),
    y: maxScrollTop === 0 ? 0 : clamp((scrollTop / maxScrollTop) * maxY, 0, maxY),
  };
}

export function getCanvasScrollForMiniMapPoint({
  bounds,
  canvasScale = 1,
  clientHeight,
  clientWidth,
  miniMapHeight,
  miniMapWidth,
  pointX,
  pointY,
  scrollHeight,
  scrollWidth,
}) {
  if (bounds) {
    const miniMapScale = Math.min(miniMapWidth / bounds.width, miniMapHeight / bounds.height);
    const maxScrollLeft = Math.max(0, scrollWidth - clientWidth);
    const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
    const targetX = bounds.minX + pointX / miniMapScale;
    const targetY = bounds.minY + pointY / miniMapScale;

    return {
      left: Math.round(clamp(targetX * canvasScale - clientWidth / 2, 0, maxScrollLeft)),
      top: Math.round(clamp(targetY * canvasScale - clientHeight / 2, 0, maxScrollTop)),
    };
  }

  const viewport = getMiniMapViewportRect({
    clientHeight,
    clientWidth,
    miniMapHeight,
    miniMapWidth,
    scrollHeight,
    scrollLeft: 0,
    scrollTop: 0,
    scrollWidth,
  });
  const maxScrollLeft = Math.max(0, scrollWidth - clientWidth);
  const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
  const maxX = Math.max(0, miniMapWidth - viewport.width);
  const maxY = Math.max(0, miniMapHeight - viewport.height);
  const x = clamp(pointX - viewport.width / 2, 0, maxX);
  const y = clamp(pointY - viewport.height / 2, 0, maxY);

  return {
    left: maxX === 0 ? 0 : Math.round((x / maxX) * maxScrollLeft),
    top: maxY === 0 ? 0 : Math.round((y / maxY) * maxScrollTop),
  };
}

export function getNextMiniMapSize({
  deltaX,
  deltaY,
  maxHeight = maxMiniMapHeight,
  maxWidth = maxMiniMapWidth,
  minHeight = minMiniMapHeight,
  minWidth = minMiniMapWidth,
  startHeight,
  startWidth,
}) {
  return {
    height: clamp(startHeight - deltaY, minHeight, maxHeight),
    width: clamp(startWidth - deltaX, minWidth, maxWidth),
  };
}

export function getNextTableNodeSize({
  deltaX,
  deltaY,
  maxHeight = maxTableNodeHeight,
  maxWidth = maxTableNodeWidth,
  minHeight = minTableNodeHeight,
  minWidth = minTableNodeWidth,
  startHeight,
  startWidth,
}) {
  return {
    height: clamp(startHeight + deltaY, minHeight, maxHeight),
    width: clamp(startWidth + deltaX, minWidth, maxWidth),
  };
}
