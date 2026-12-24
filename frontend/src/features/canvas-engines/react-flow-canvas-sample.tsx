"use client";

import {
  Background,
  Controls,
  ConnectionMode,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  addEdge,
  reconnectEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { memo, useCallback, useMemo, useState } from "react";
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

type SampleRelationshipEdge = Edge<Record<string, never>, "smoothstep">;

const sourceHandleIds = {
  bottom: "table-bottom",
  left: "table-left",
  right: "table-right",
  top: "table-top",
} as const;

const sideConnectionZones = [
  { axis: "horizontal", key: "top", position: Position.Top },
  { axis: "vertical", key: "left", position: Position.Left },
  { axis: "vertical", key: "right", position: Position.Right },
  { axis: "horizontal", key: "bottom", position: Position.Bottom },
] as const;

const tableNodeTypes = {
  table: memo(function TableNode({ data }: NodeProps<Node<TableNodeData>>) {
    const table = data.table;
    const visibleColumns = table.columns.slice(0, 7);
    const hiddenColumnCount = table.columns.length - visibleColumns.length;

    return (
      <div className="w-60 cursor-grab overflow-hidden rounded-md border border-border-subtle bg-surface text-left shadow-sm active:cursor-grabbing">
        {sideConnectionZones.map((handle) => (
          <Handle
            className={
              handle.axis === "horizontal"
                ? "!h-5 !w-[calc(100%-16px)] !rounded-none !border-0 !bg-transparent"
                : "!h-[calc(100%-16px)] !w-5 !rounded-none !border-0 !bg-transparent"
            }
            id={sourceHandleIds[handle.key]}
            key={sourceHandleIds[handle.key]}
            position={handle.position}
            style={handle.axis === "horizontal" ? { left: "50%" } : { top: "50%" }}
            type="source"
          />
        ))}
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

export function ReactFlowCanvasSample({ data }: { data: SampleErdData }) {
  const tableById = useMemo(() => new Map(data.tables.map((table) => [table.id, table])), [data.tables]);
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
          height: table.height,
          width: table.width,
        },
      })),
    [data.tables],
  );
  const initialEdges = useMemo<SampleRelationshipEdge[]>(
    () =>
      data.relationships.map((relationship) => {
        const sourceTable = tableById.get(relationship.sourceTableId);
        const targetTable = tableById.get(relationship.targetTableId);
        const handles =
          sourceTable && targetTable
            ? getInitialRelationshipHandles(sourceTable, targetTable)
            : {
                sourceHandle: sourceHandleIds.right,
                targetHandle: sourceHandleIds.left,
              };

        return {
          id: relationship.id,
          label: relationship.label,
          labelStyle: {
            fill: "transparent",
            fontSize: 10,
            fontWeight: 700,
          },
          markerEnd:
            relationship.label === "N:M"
              ? undefined
              : {
                  type: MarkerType.ArrowClosed,
                },
          reconnectable: true,
          source: relationship.sourceTableId,
          sourceHandle: handles.sourceHandle,
          style: {
            opacity: 0,
            stroke: "transparent",
            strokeWidth: 0,
          },
          target: relationship.targetTableId,
          targetHandle: handles.targetHandle,
          type: "smoothstep",
        };
      }),
    [data.relationships, tableById],
  );
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const editableTableById = useMemo(
    () =>
      new Map<string, PositionedSampleTable>(
        nodes.map((node) => [
          node.id,
          {
            ...node.data.table,
            x: node.position.x,
            y: node.position.y,
          },
        ]),
      ),
    [nodes],
  );
  const [editableRelationships, setEditableRelationships] = useState<CustomRelationship[]>(() => createInitialCustomRelationships(data));
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const connectRelationship = useCallback(
    (connection: Connection) => {
      setEdges((currentEdges) =>
        addEdge(
          {
            ...connection,
            id: `sample-relationship-${crypto.randomUUID()}`,
            label: "1:N",
            labelStyle: {
              fill: "transparent",
              fontSize: 10,
              fontWeight: 700,
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
            },
            reconnectable: true,
            style: {
              opacity: 0,
              stroke: "transparent",
              strokeWidth: 0,
            },
            type: "smoothstep",
          },
          currentEdges,
        ),
      );
    },
    [setEdges],
  );
  const reconnectRelationship = useCallback(
    (oldEdge: SampleRelationshipEdge, newConnection: Connection) => {
      setEdges((currentEdges) => reconnectEdge(oldEdge, newConnection, currentEdges, { shouldReplaceId: false }));
    },
    [setEdges],
  );
  const addSampleRelationship = useCallback(() => {
    const source = data.tables[0];
    const target = data.tables[1];

    if (!source || !target) {
      return;
    }

    setEdges((currentEdges) =>
      addEdge(
        {
          id: `sample-relationship-${crypto.randomUUID()}`,
          label: "1:N",
          labelStyle: {
            fill: "transparent",
            fontSize: 10,
            fontWeight: 700,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
          },
          reconnectable: true,
          source: source.id,
          sourceHandle: sourceHandleIds.bottom,
          style: {
            opacity: 0,
            stroke: "transparent",
            strokeWidth: 0,
          },
          target: target.id,
          targetHandle: sourceHandleIds.top,
          type: "smoothstep",
        },
        currentEdges,
      ),
    );
    setEditableRelationships((current) => [
      ...current,
      {
        bendRatio: 0.5,
        id: `editable-relationship-${crypto.randomUUID()}`,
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
  }, [data.tables, setEdges]);
  const deleteSampleRelationship = useCallback(() => {
    setEdges((currentEdges) => {
      const edgeId = selectedEdgeId ?? currentEdges.at(-1)?.id;

      if (!edgeId) {
        return currentEdges;
      }

      setSelectedEdgeId(null);
      return currentEdges.filter((edge) => edge.id !== edgeId);
    });
    setEditableRelationships((current) => current.slice(0, -1));
  }, [selectedEdgeId, setEdges]);
  const updateEditableRelationshipAnchor = useCallback((edgeId: string, endpoint: "source" | "target", anchor: TableAnchor) => {
    setEditableRelationships((current) =>
      current.map((relationship) =>
        relationship.id === edgeId
          ? {
              ...relationship,
              [endpoint]: anchor,
            }
          : relationship,
      ),
    );
  }, []);
  const updateEditableRelationshipBend = useCallback((edgeId: string, bendRatio: number) => {
    setEditableRelationships((current) =>
      current.map((relationship) =>
        relationship.id === edgeId
          ? {
              ...relationship,
              bendRatio: Math.min(Math.max(bendRatio, 0.1), 0.9),
            }
          : relationship,
      ),
    );
  }, []);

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
        edges={edges}
        edgesReconnectable
        connectionMode={ConnectionMode.Loose}
        maxZoom={1.6}
        minZoom={0.15}
        nodes={nodes}
        nodesDraggable
        nodeTypes={tableNodeTypes}
        nodesConnectable
        onConnect={connectRelationship}
        onEdgesChange={onEdgesChange}
        onEdgeClick={(_, edge) => setSelectedEdgeId(edge.id)}
        onNodesChange={onNodesChange}
        onReconnect={reconnectRelationship}
      >
        <CustomRelationshipOverlay
          relationships={editableRelationships}
          tableById={editableTableById}
          onAnchorChange={updateEditableRelationshipAnchor}
          onBendChange={updateEditableRelationshipBend}
        />
        <Background color="var(--canvas-grid)" gap={24} />
        <MiniMap pannable zoomable nodeColor="var(--accent-muted)" />
        <Controls position="bottom-left" />
      </ReactFlow>
    </div>
  );
}

function getInitialRelationshipHandles(sourceTable: SampleErdTable, targetTable: SampleErdTable) {
  const sourceCenterX = sourceTable.x + sourceTable.width / 2;
  const sourceCenterY = sourceTable.y + sourceTable.height / 2;
  const targetCenterX = targetTable.x + targetTable.width / 2;
  const targetCenterY = targetTable.y + targetTable.height / 2;
  const deltaX = targetCenterX - sourceCenterX;
  const deltaY = targetCenterY - sourceCenterY;

  if (Math.abs(deltaY) > Math.abs(deltaX)) {
    return deltaY >= 0
      ? {
          sourceHandle: sourceHandleIds.bottom,
          targetHandle: sourceHandleIds.top,
        }
      : {
          sourceHandle: sourceHandleIds.top,
          targetHandle: sourceHandleIds.bottom,
        };
  }

  return deltaX >= 0
    ? {
        sourceHandle: sourceHandleIds.right,
        targetHandle: sourceHandleIds.left,
      }
    : {
        sourceHandle: sourceHandleIds.left,
        targetHandle: sourceHandleIds.right,
      };
}
