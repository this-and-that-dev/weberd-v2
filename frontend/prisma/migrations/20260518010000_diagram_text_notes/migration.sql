-- CreateTable
CREATE TABLE "DiagramTextNote" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "diagramId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "positionX" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "positionY" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "width" DOUBLE PRECISION NOT NULL DEFAULT 220,
    "height" DOUBLE PRECISION NOT NULL DEFAULT 96,
    "fontSize" INTEGER NOT NULL DEFAULT 16,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiagramTextNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DiagramTextNote_projectId_idx" ON "DiagramTextNote"("projectId");

-- CreateIndex
CREATE INDEX "DiagramTextNote_diagramId_idx" ON "DiagramTextNote"("diagramId");

-- CreateIndex
CREATE INDEX "DiagramTextNote_diagramId_createdAt_idx" ON "DiagramTextNote"("diagramId", "createdAt");

-- AddForeignKey
ALTER TABLE "DiagramTextNote" ADD CONSTRAINT "DiagramTextNote_diagramId_fkey" FOREIGN KEY ("diagramId") REFERENCES "Diagram"("id") ON DELETE CASCADE ON UPDATE CASCADE;
