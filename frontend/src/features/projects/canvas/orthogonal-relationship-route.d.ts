export type RelationshipRouteSide = "top" | "bottom" | "left" | "right";

export type RelationshipRouteWaypoints = {
  version: 2;
  sourceSide: RelationshipRouteSide;
  sourceOffset: number;
  targetSide: RelationshipRouteSide;
  targetOffset: number;
  bends: number[];
};

export type RouteCanvasBounds = {
  minX?: number;
  minY?: number;
  maxX?: number;
  maxY?: number;
};

export type RouteTableBox = {
  x: number;
  y: number;
  width?: number;
  height?: number;
};

export type RouteRect = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
};

export type RenderedRouteSegment = {
  dragAxis: "x" | "y";
  dragOffsetKey: "sourceY" | "targetX" | "targetY" | "targetCornerY" | "x" | "y";
  dragOffsetKeys?: ("sourceY" | "targetX" | "targetY" | "targetCornerY" | "x" | "y")[];
  draggable: boolean;
  id: string;
  orientation: "horizontal" | "vertical";
  x1: number;
  x2: number;
  y1: number;
  y2: number;
};

export type RenderedOrthogonalRoute = {
  bendX: number;
  bendY: number;
  labelX: number;
  labelY: number;
  pathD: string;
  routeSegments: RenderedRouteSegment[];
  routeState: RelationshipRouteWaypoints;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
};

export const defaultRelationshipTableWidth: number;
export const defaultRelationshipTableHeight: number;
export const relationshipBorderCornerInset: number;
export const relationshipEndpointMinStub: number;
export const relationshipCanvasMinCoord: number;

export function isVerticalBorderSide(side: RelationshipRouteSide): boolean;
export function getOppositeBorderSide(side: RelationshipRouteSide): RelationshipRouteSide;
export function getTableRect(node: RouteTableBox): RouteRect;
export function getBorderAnchorRange(
  rect: RouteRect,
  side: RelationshipRouteSide,
): {
  center: number;
  inset: number;
  max: number;
  min: number;
  rawMax: number;
  rawMin: number;
};
export function parseRelationshipRouteWaypoints(value: unknown): RelationshipRouteWaypoints | null;
export function areRelationshipRouteWaypointsEqual(left: unknown, right: unknown): boolean;
export function createDefaultOrthogonalRouteState(
  sourceRect: RouteRect,
  targetRect: RouteRect,
  canvasBounds?: RouteCanvasBounds | null,
): RelationshipRouteWaypoints;
export function reconcileRouteState(
  state: RelationshipRouteWaypoints | null | undefined,
  sourceRect: RouteRect,
  targetRect: RouteRect,
  canvasBounds?: RouteCanvasBounds | null,
): RelationshipRouteWaypoints;
export function buildPointsFromRouteState(
  state: RelationshipRouteWaypoints,
  sourceRect: RouteRect,
  targetRect: RouteRect,
  sourceMarkerGap?: number,
  targetMarkerGap?: number,
): Array<{ x: number; y: number }>;
export function dragOrthogonalRouteSegment(input: {
  canvasBounds?: RouteCanvasBounds | null;
  delta: number;
  routeState: RelationshipRouteWaypoints;
  segmentIndex: number;
  source: RouteTableBox;
  target: RouteTableBox;
}): RelationshipRouteWaypoints;
export function convertPointsToRouteState(
  points: Array<{ x: number; y: number }>,
  sourceRect: RouteRect,
  targetRect: RouteRect,
  canvasBounds?: RouteCanvasBounds | null,
): RelationshipRouteWaypoints;
export function buildRenderedOrthogonalRoute(input: {
  canvasBounds?: RouteCanvasBounds | null;
  routeState: RelationshipRouteWaypoints;
  source: RouteTableBox;
  sourceMarkerGap?: number;
  target: RouteTableBox;
  targetMarkerGap?: number;
}): RenderedOrthogonalRoute;
