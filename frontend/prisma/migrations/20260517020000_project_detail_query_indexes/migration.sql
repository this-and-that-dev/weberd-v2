-- Project detail, folder ERD loading, and change-heavy canvas queries commonly
-- filter by parent id and then sort by these columns.
CREATE INDEX "ErdFolder_projectId_updatedAt_idx" ON "ErdFolder"("projectId", "updatedAt");
CREATE INDEX "Diagram_folderId_updatedAt_idx" ON "Diagram"("folderId", "updatedAt");
CREATE INDEX "TableNode_diagramId_name_idx" ON "TableNode"("diagramId", "name");
CREATE INDEX "ColumnDefinition_tableId_sortOrder_idx" ON "ColumnDefinition"("tableId", "sortOrder");
CREATE INDEX "Relationship_diagramId_createdAt_idx" ON "Relationship"("diagramId", "createdAt");
CREATE INDEX "TableConstraint_tableId_createdAt_idx" ON "TableConstraint"("tableId", "createdAt");
CREATE INDEX "TableConstraintColumn_constraintId_sortOrder_idx" ON "TableConstraintColumn"("constraintId", "sortOrder");
