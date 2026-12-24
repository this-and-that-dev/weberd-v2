import type { RelationshipRouteWaypoints } from "@/features/projects/canvas/orthogonal-relationship-route";

export type CanvasDisplayMode = "logical" | "physical" | "both";
export type RelationshipType = "MANY_TO_ONE" | "MANY_TO_MANY" | "ONE_TO_ONE";

export type DiagramColumn = {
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

export type DiagramTable = {
  id: string;
  name: string;
  displayName: string | null;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  columns: DiagramColumn[];
};

export type DiagramRelationship = {
  id: string;
  relationshipType?: RelationshipType;
  foreignKeyTableId: string;
  referencedTableId: string;
  routeBendOffsetX?: number;
  routeBendOffsetY?: number;
  routeSourceOffsetY?: number;
  routeTargetOffsetX?: number;
  routeTargetOffsetY?: number;
  routeTargetCornerOffsetY?: number;
  routeWaypoints?: RelationshipRouteWaypoints | null;
};

export type DiagramTextNote = {
  id: string;
  content: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  fontSize: number;
};

export type DiagramData = {
  id: string;
  tables: DiagramTable[];
  relationships: DiagramRelationship[];
  textNotes: DiagramTextNote[];
};

export type DiagramLayoutSnapshot = {
  id: string;
  name: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
}[];

export type PendingRelationshipStart = {
  tableId: string;
} | null;

export type CanvasRect = {
  height: number;
  width: number;
  x: number;
  y: number;
};
