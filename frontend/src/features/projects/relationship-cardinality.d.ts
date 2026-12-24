export type RelationshipType = "MANY_TO_ONE" | "MANY_TO_MANY" | "ONE_TO_ONE";

export const relationshipTypes: RelationshipType[];

export function getRelationshipCardinalityLabel(type?: RelationshipType): string;

export function getRelationshipLineMarkers(type?: RelationshipType): {
  start: "many" | "one";
  end: "many" | "one";
};

export function getRelationshipIconPattern(type?: RelationshipType): {
  left: "many" | "one";
  right: "many" | "one";
};

export function singularizeTableName(name: string): string;

export function buildJoinTablePlan(input: {
  sourceTableName: string;
  targetTableName: string;
  sourceTablePosition: { x: number; y: number };
  targetTablePosition: { x: number; y: number };
}): {
  tableName: string;
  sourceColumnName: string;
  targetColumnName: string;
  positionX: number;
  positionY: number;
};

export function buildOneToManyRelationshipDraft(input: {
  parentTable: {
    id: string;
    name: string;
    columns: Array<{
      id: string;
      name: string;
      type: string;
      isPrimaryKey: boolean;
    }>;
  };
  childTable: {
    id: string;
    name: string;
    columns: Array<{
      id: string;
      name: string;
      type: string;
      isPrimaryKey: boolean;
    }>;
  };
}): {
  foreignKeyTableId: string;
  referencedTableId: string;
  referencedColumnId: string | null;
  foreignKeyColumnId: string | null;
  shouldCreateForeignKey: boolean;
  suggestedForeignKeyName: string;
  suggestedForeignKeyType: string;
};
