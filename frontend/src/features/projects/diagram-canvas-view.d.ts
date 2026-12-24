import type { RelationshipRouteWaypoints, RouteCanvasBounds } from "./canvas/orthogonal-relationship-route";

export type { RelationshipRouteWaypoints, RouteCanvasBounds };

export const minCanvasZoom: number;
export const maxCanvasZoom: number;
export const canvasZoomStep: number;
export const tableNodeWidth: number;
export const tableNodeHeight: number;
export const minTableNodeWidth: number;
export const minTableNodeHeight: number;
export const maxTableNodeWidth: number;
export const maxTableNodeHeight: number;
export const miniMapPadding: number;
export const defaultMiniMapWidth: number;
export const defaultMiniMapHeight: number;
export const minMiniMapWidth: number;
export const minMiniMapHeight: number;
export const maxMiniMapWidth: number;
export const maxMiniMapHeight: number;
export const relationshipMarkerGap: number;
export const relationshipBorderCornerInset: number;
export const relationshipCanvasMinCoord: number;
export const relationshipEndpointMinStub: number;
export const tableHeaderHeight: number;
export const tableColumnRowHeight: number;
export const tableFooterRowHeight: number;
export const minimumVisibleTableColumnCount: number;

export type CanvasPoint = {
  height?: number;
  width?: number;
  x: number;
  y: number;
};

export type MiniMapBounds = {
  height: number;
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
  width: number;
};

export type MiniMapViewportInput = {
  bounds?: MiniMapBounds;
  canvasScale?: number;
  clientHeight: number;
  clientWidth: number;
  miniMapHeight: number;
  miniMapWidth: number;
  scrollHeight: number;
  scrollLeft: number;
  scrollTop: number;
  scrollWidth: number;
};

export type MiniMapViewportRect = {
  height: number;
  width: number;
  x: number;
  y: number;
};

export type MiniMapPointInput = Omit<MiniMapViewportInput, "scrollLeft" | "scrollTop"> & {
  pointX: number;
  pointY: number;
};

export type CanvasScrollPoint = {
  left: number;
  top: number;
};

export type MiniMapContentBoundsInput = {
  canvasScale?: number;
  scrollHeight: number;
  scrollWidth: number;
};

export type RelationshipLinePointInput = {
  bendOffset?: number | {
    sourceY?: number;
    targetX?: number;
    targetCornerY?: number;
    targetY?: number;
    waypoints?: RelationshipRouteWaypoints | null;
    x?: number;
    y?: number;
  };
  canvasBounds?: RouteCanvasBounds | null;
  sourceMarkerGap?: number;
  source: CanvasPoint;
  targetMarkerGap?: number;
  target: CanvasPoint;
};

export type RelationshipRouteOffset = {
  sourceY: number;
  targetX: number;
  targetY: number;
  targetCornerY: number;
  waypoints?: RelationshipRouteWaypoints | null;
  x: number;
  y: number;
};

export type RelationshipRouteSegment = {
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

export type RelationshipLinePoints = {
  bendX?: number;
  bendY?: number;
  labelX: number;
  labelY: number;
  pathD?: string;
  routeSegments?: RelationshipRouteSegment[];
  routeState?: RelationshipRouteWaypoints;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
};

export type MiniMapSizeInput = {
  deltaX: number;
  deltaY: number;
  maxHeight?: number;
  maxWidth?: number;
  minHeight?: number;
  minWidth?: number;
  startHeight: number;
  startWidth: number;
};

export type MiniMapSize = {
  height: number;
  width: number;
};

export type TableNodeSizeInput = {
  deltaX: number;
  deltaY: number;
  maxHeight?: number;
  maxWidth?: number;
  minHeight?: number;
  minWidth?: number;
  startHeight: number;
  startWidth: number;
};

export type VisibleTableColumnCountInput = {
  columnCount: number;
  footerRowHeight?: number;
  headerHeight?: number;
  nodeHeight: number;
  rowHeight?: number;
};

export type MinimumTableNodeHeightInput = {
  columnCount: number;
  footerRowHeight?: number;
  headerHeight?: number;
  minHeight?: number;
  minimumVisibleColumnCount?: number;
  rowHeight?: number;
};

export function parseRelationshipRouteWaypoints(value: unknown): RelationshipRouteWaypoints | null;

export function areRelationshipRouteWaypointsEqual(left: unknown, right: unknown): boolean;

export function getNextCanvasZoom(currentZoom: number, delta: number): number;

export function getMiniMapBounds(positions: CanvasPoint[]): MiniMapBounds;

export function getMiniMapContentBounds(input: MiniMapContentBoundsInput): MiniMapBounds;

export function getResponsiveMiniMapSize(isMobileViewport: boolean): MiniMapSize;

export function getRelationshipLinePoints(input: RelationshipLinePointInput): RelationshipLinePoints;

export function getOrthogonalRelationshipRoute(input: RelationshipLinePointInput): RelationshipLinePoints;

export function getNextRelationshipRouteOffsetForSegmentDrag(input: {
  bendOffset?: RelationshipLinePointInput["bendOffset"];
  canvasBounds?: RouteCanvasBounds | null;
  delta: number;
  dragOffsetKey: RelationshipRouteSegment["dragOffsetKey"];
  dragOffsetKeys?: RelationshipRouteSegment["dragOffsetKey"][];
  orientation: RelationshipRouteSegment["orientation"];
  segmentId: string;
  source: CanvasPoint;
  startCoordinate: number;
  target: CanvasPoint;
}): RelationshipRouteOffset;

export function getRelationshipRouteHandleSegments(routeSegments: RelationshipRouteSegment[]): RelationshipRouteSegment[];

export function getMiniMapViewportRect(input: MiniMapViewportInput): MiniMapViewportRect;

export function getCanvasScrollForMiniMapPoint(input: MiniMapPointInput): CanvasScrollPoint;

export function getNextMiniMapSize(input: MiniMapSizeInput): MiniMapSize;

export function getNextTableNodeSize(input: TableNodeSizeInput): MiniMapSize;

export function getVisibleTableColumnCount(input: VisibleTableColumnCountInput): number;

export function getMinimumTableNodeHeight(input: MinimumTableNodeHeightInput): number;
