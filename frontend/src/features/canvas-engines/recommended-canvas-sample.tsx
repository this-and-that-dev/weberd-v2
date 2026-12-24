"use client";

import { Background, Controls, MiniMap, ReactFlow, useNodesState, type Node, type NodeProps } from "@xyflow/react";
import { memo, useMemo, useState } from "react";
import {
  CustomRelationshipOverlay,
  createInitialCustomRelationships,
  type CustomRelationship,
  type PositionedSampleTable,
  type TableAnchor,
} from "@/features/canvas-engines/custom-anchor-canvas-sample";
import type { SampleErdData, SampleErdTable } from "@/features/canvas-engines/sample-erd-data";

type TableNodeData = {
  table: SampleErdTable;
};

const recommendedNodeTypes = {
  table: memo(function TableNode({ data }: NodeProps<Node<TableNodeData>>) {
    const table = data.table;
    const visibleColumns = table.columns.slice(0, 7);
    const hiddenColumnCount = table.columns.length - visibleColumns.length;

    return (
      <div className="w-64 cursor-grab overflow-hidden rounded-md border border-border-subtle bg-surface text-left shadow-sm active:cursor-grabbing">
        <div className="border-b border-border-subtle bg-surface-muted px-3 py-2">
          <p className="truncate text-sm font-semibold text-text-primary">{table.displayName}</p>
          <p className="truncate font-mono text-[11px] text-text-muted">{table.name}</p>
        </div>
        <div className="divide-y divide-border-subtle">
          {visibleColumns.map((column) => (
            <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-1.5" key={column.id}>
              <span className="text-[10px] font-bold text-accent">{column.key ?? ""}</span>
              <span className="truncate font-mono text-[11px] font-medium text-text-primary">{column.name}</span>
              <span className="truncate text-[11px] text-text-muted">{column.type}</span>
            </div>
          ))}
          {hiddenColumnCount > 0 ? (
            <div className="px-3 py-1.5 text-[11px] text-text-muted">+{hiddenColumnCount}개 컬럼</div>
          ) : null}
        </div>
      </div>
    );
  }),
};

export function RecommendedCanvasSample({ data }: { data: SampleErdData }) {
  const initialNodes = useMemo<Node<TableNodeData>[]>(
    () =>
      data.tables.map((table) => ({
        id: table.id,
        type: "table",
        position: {
          x: table.x,
          y: table.y,
        },
        data: {
          table,
        },
        initialHeight: table.height,
        initialWidth: table.width,
        style: {
          width: 256,
        },
      })),
    [data.tables],
  );
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const tableById = useMemo(
    () =>
      new Map<string, PositionedSampleTable>(
        nodes.map((node) => [
          node.id,
          {
            ...node.data.table,
            height: getMeasuredNodeSize(node).height,
            width: getMeasuredNodeSize(node).width,
            x: node.position.x,
            y: node.position.y,
          },
        ]),
      ),
    [nodes],
  );
  const [relationships, setRelationships] = useState<CustomRelationship[]>(() => createInitialCustomRelationships(data));

  function addSampleRelationship() {
    const source = data.tables[0];
    const target = data.tables[1];

    if (!source || !target) {
      return;
    }

    setRelationships((current) => [
      ...current,
      {
        bendRatio: 0.5,
        id: `recommended-relationship-${crypto.randomUUID()}`,
        label: "1:N",
        source: {
          ratio: 0.5,
          side: "right",
          tableId: source.id,
        },
        target: {
          ratio: 0.5,
          side: "left",
          tableId: target.id,
        },
      },
    ]);
  }

  function deleteSampleRelationship() {
    setRelationships((current) => current.slice(0, -1));
  }

  function updateRelationshipAnchor(edgeId: string, endpoint: "source" | "target", anchor: TableAnchor) {
    setRelationships((current) => current.map((relationship) => (relationship.id === edgeId ? { ...relationship, [endpoint]: anchor } : relationship)));
  }

  function updateRelationshipBend(edgeId: string, bendRatio: number) {
    setRelationships((current) =>
      current.map((relationship) =>
        relationship.id === edgeId ? { ...relationship, bendRatio: Math.min(Math.max(bendRatio, 0.1), 0.9) } : relationship,
      ),
    );
  }

  return (
    <div className="relative h-[620px] overflow-hidden rounded-md border border-border-subtle bg-surface">
      <div className="absolute right-3 top-3 z-10 flex gap-2">
        <button className="rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-text-primary shadow-sm hover:bg-surface-muted" type="button" onClick={addSampleRelationship}>
          관계선 추가
        </button>
        <button className="rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-text-primary shadow-sm hover:bg-surface-muted" type="button" onClick={deleteSampleRelationship}>
          관계선 삭제
        </button>
      </div>
      <ReactFlow
        defaultViewport={{ x: 24, y: 24, zoom: 0.7 }}
        edges={[]}
        maxZoom={1.6}
        minZoom={0.15}
        nodes={nodes}
        nodesDraggable
        nodeTypes={recommendedNodeTypes}
        onNodesChange={onNodesChange}
      >
        <CustomRelationshipOverlay
          cardinalityVariant="icon"
          relationships={relationships}
          tableById={tableById}
          onAnchorChange={updateRelationshipAnchor}
          onBendChange={updateRelationshipBend}
        />
        <Background color="var(--canvas-grid)" gap={24} />
        <MiniMap pannable zoomable nodeColor="var(--accent-muted)" />
        <Controls position="bottom-left" />
      </ReactFlow>
    </div>
  );
}

function getMeasuredNodeSize(node: Node<TableNodeData>) {
  return {
    height: node.measured?.height ?? node.height ?? node.initialHeight ?? node.data.table.height,
    width: node.measured?.width ?? node.width ?? node.initialWidth ?? node.data.table.width,
  };
}
