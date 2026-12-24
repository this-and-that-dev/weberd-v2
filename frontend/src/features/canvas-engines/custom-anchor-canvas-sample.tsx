"use client";

import { Background, Controls, MiniMap, ReactFlow, ViewportPortal, useNodesState, useReactFlow, type Node, type NodeProps } from "@xyflow/react";
import { memo, useMemo, useState } from "react";
import type { SampleErdData, SampleErdRelationship, SampleErdTable } from "@/features/canvas-engines/sample-erd-data";

type TableNodeData = {
  table: SampleErdTable;
};

export type AnchorSide = "top" | "right" | "bottom" | "left";

export type TableAnchor = {
  ratio: number;
  side: AnchorSide;
  tableId: string;
};

export type CustomRelationship = {
  bendRatio: number;
  id: string;
  label: SampleErdRelationship["label"];
  source: TableAnchor;
  target: TableAnchor;
};

export type PositionedSampleTable = SampleErdTable & {
  x: number;
  y: number;
};

const customTableNodeTypes = {
  table: memo(function TableNode({ data }: NodeProps<Node<TableNodeData>>) {
    const table = data.table;
    const visibleColumns = table.columns.slice(0, 7);
    const hiddenColumnCount = table.columns.length - visibleColumns.length;

    return (
      <div className="w-60 cursor-grab overflow-hidden rounded-md border border-border-subtle bg-surface text-left shadow-sm active:cursor-grabbing">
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

export function CustomAnchorCanvasSample({ data }: { data: SampleErdData }) {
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
          width: table.width,
        },
      })),
    [data.tables],
  );
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const tableById = useMemo(
    () =>
      new Map(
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

  function updateRelationshipAnchor(edgeId: string, endpoint: "source" | "target", anchor: TableAnchor) {
    setRelationships((current) =>
      current.map((relationship) =>
        relationship.id === edgeId
          ? {
              ...relationship,
              [endpoint]: anchor,
            }
          : relationship,
      ),
    );
  }

  function updateRelationshipBend(edgeId: string, bendRatio: number) {
    setRelationships((current) =>
      current.map((relationship) =>
        relationship.id === edgeId
          ? {
              ...relationship,
              bendRatio: clamp(bendRatio, 0.1, 0.9),
            }
          : relationship,
      ),
    );
  }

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
        id: `custom-relationship-${crypto.randomUUID()}`,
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
        nodeTypes={customTableNodeTypes}
        onNodesChange={onNodesChange}
      >
        <CustomRelationshipOverlay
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

export function createInitialCustomRelationships(data: SampleErdData): CustomRelationship[] {
  return data.relationships.map((relationship) => {
    const sourceTable = data.tables.find((table) => table.id === relationship.sourceTableId);
    const targetTable = data.tables.find((table) => table.id === relationship.targetTableId);
    const anchors = sourceTable && targetTable ? getNaturalInitialAnchors(sourceTable, targetTable) : null;

    return {
      bendRatio: 0.5,
      id: relationship.id,
      label: relationship.label,
      source: anchors?.source ?? {
        ratio: 0.5,
        side: "right",
        tableId: relationship.sourceTableId,
      },
      target: anchors?.target ?? {
        ratio: 0.5,
        side: "left",
        tableId: relationship.targetTableId,
      },
    };
  });
}

function getNaturalInitialAnchors(sourceTable: SampleErdTable, targetTable: SampleErdTable) {
  const sourceCenterX = sourceTable.x + sourceTable.width / 2;
  const sourceCenterY = sourceTable.y + sourceTable.height / 2;
  const targetCenterX = targetTable.x + targetTable.width / 2;
  const targetCenterY = targetTable.y + targetTable.height / 2;
  const deltaX = targetCenterX - sourceCenterX;
  const deltaY = targetCenterY - sourceCenterY;

  if (Math.abs(deltaY) > Math.abs(deltaX)) {
    return deltaY >= 0
      ? {
          source: { ratio: 0.5, side: "bottom" as const, tableId: sourceTable.id },
          target: { ratio: 0.5, side: "top" as const, tableId: targetTable.id },
        }
      : {
          source: { ratio: 0.5, side: "top" as const, tableId: sourceTable.id },
          target: { ratio: 0.5, side: "bottom" as const, tableId: targetTable.id },
        };
  }

  return deltaX >= 0
    ? {
        source: { ratio: 0.5, side: "right" as const, tableId: sourceTable.id },
        target: { ratio: 0.5, side: "left" as const, tableId: targetTable.id },
      }
    : {
        source: { ratio: 0.5, side: "left" as const, tableId: sourceTable.id },
        target: { ratio: 0.5, side: "right" as const, tableId: targetTable.id },
      };
}

export function CustomRelationshipOverlay({
  cardinalityVariant = "text",
  relationships,
  tableById,
  onAnchorChange,
  onBendChange,
}: {
  cardinalityVariant?: "text" | "icon";
  relationships: CustomRelationship[];
  tableById: Map<string, PositionedSampleTable>;
  onAnchorChange: (edgeId: string, endpoint: "source" | "target", anchor: TableAnchor) => void;
  onBendChange: (edgeId: string, bendRatio: number) => void;
}) {
  const { screenToFlowPosition } = useReactFlow();
  const renderedRelationships = relationships
    .map((relationship) => {
      const sourceTable = tableById.get(relationship.source.tableId);
      const targetTable = tableById.get(relationship.target.tableId);

      if (!sourceTable || !targetTable) {
        return null;
      }

      const sourcePoint = getAnchorPoint(sourceTable, relationship.source);
      const targetPoint = getAnchorPoint(targetTable, relationship.target);
      const route = getOrthogonalRoute(sourcePoint, targetPoint, relationship.source.side, relationship.target.side, relationship.bendRatio);

      return {
        relationship,
        route,
        sourcePoint,
        targetPoint,
      };
    })
    .filter((relationship): relationship is NonNullable<typeof relationship> => relationship !== null);

  function startAnchorDrag(edgeId: string, endpoint: "source" | "target") {
    return (event: React.PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();

      function moveAnchor(pointerEvent: PointerEvent) {
        const point = screenToFlowPosition({
          x: pointerEvent.clientX,
          y: pointerEvent.clientY,
        });
        const anchor = getClosestTableAnchor(point, tableById);

        if (anchor) {
          onAnchorChange(edgeId, endpoint, anchor);
        }
      }

      function stopAnchorDrag(pointerEvent: PointerEvent) {
        moveAnchor(pointerEvent);
        window.removeEventListener("pointermove", moveAnchor);
        window.removeEventListener("pointerup", stopAnchorDrag);
      }

      window.addEventListener("pointermove", moveAnchor);
      window.addEventListener("pointerup", stopAnchorDrag);
    };
  }

  function startBendDrag(relationship: CustomRelationship, route: ReturnType<typeof getOrthogonalRoute>) {
    return (event: React.PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const dragStartPoint = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      const dragStartValue = route.axis === "horizontal" ? dragStartPoint.x : dragStartPoint.y;
      const controlValue = route.axis === "horizontal" ? route.control.x : route.control.y;
      const dragOffset = dragStartValue - controlValue;

      function moveBend(pointerEvent: PointerEvent) {
        const point = screenToFlowPosition({
          x: pointerEvent.clientX,
          y: pointerEvent.clientY,
        });
        const pointerValue = route.axis === "horizontal" ? point.x - dragOffset : point.y - dragOffset;
        const range = route.bendEnd - route.bendStart || 1;
        const nextRatio = (pointerValue - route.bendStart) / range;

        onBendChange(relationship.id, nextRatio);
      }

      function stopBendDrag() {
        window.removeEventListener("pointermove", moveBend);
        window.removeEventListener("pointerup", stopBendDrag);
      }

      window.addEventListener("pointermove", moveBend);
      window.addEventListener("pointerup", stopBendDrag);
    };
  }

  return (
    <ViewportPortal>
      <svg className="pointer-events-none absolute inset-0 overflow-visible">
        {renderedRelationships.map(({ relationship, route }) => (
          <g key={relationship.id}>
            <path
              d={route.path}
              fill="none"
              stroke={relationship.label === "N:M" ? "var(--warning)" : "var(--text-secondary)"}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={relationship.label === "N:M" ? 1.8 : 1.25}
            />
            {cardinalityVariant === "icon" ? (
              <>
                <CardinalityIconMarker side={relationship.source.side} type={getCardinalityLabels(relationship.label).source} x={route.sourceCardinality.x} y={route.sourceCardinality.y} />
                <CardinalityIconMarker side={relationship.target.side} type={getCardinalityLabels(relationship.label).target} x={route.targetCardinality.x} y={route.targetCardinality.y} />
              </>
            ) : (
              <>
                <text
                  fill="var(--text-primary)"
                  fontSize={11}
                  fontWeight={800}
                  paintOrder="stroke"
                  stroke="var(--surface)"
                  strokeWidth={4}
                  textAnchor="middle"
                  x={route.sourceCardinality.x}
                  y={route.sourceCardinality.y}
                >
                  {getCardinalityLabels(relationship.label).source}
                </text>
                <text
                  fill="var(--text-primary)"
                  fontSize={11}
                  fontWeight={800}
                  paintOrder="stroke"
                  stroke="var(--surface)"
                  strokeWidth={4}
                  textAnchor="middle"
                  x={route.targetCardinality.x}
                  y={route.targetCardinality.y}
                >
                  {getCardinalityLabels(relationship.label).target}
                </text>
              </>
            )}
            <text
              fill="var(--text-secondary)"
              fontSize={10}
              fontWeight={700}
              paintOrder="stroke"
              stroke="var(--surface)"
              strokeWidth={3}
              textAnchor="middle"
              x={route.label.x}
              y={route.label.y - 8}
            >
              {relationship.label}
            </text>
          </g>
        ))}
      </svg>
      {renderedRelationships.map(({ relationship, route, sourcePoint, targetPoint }) => (
        <div key={`${relationship.id}-controls`}>
          <button
            aria-label={`${relationship.label} 시작 위치 이동`}
            className={getAnchorControlClass(cardinalityVariant, "source")}
            style={{
              left: cardinalityVariant === "icon" ? route.sourceCardinality.x : sourcePoint.x,
              top: cardinalityVariant === "icon" ? route.sourceCardinality.y : sourcePoint.y,
            }}
            title="시작 위치 이동"
            type="button"
            onPointerDown={startAnchorDrag(relationship.id, "source")}
          />
          <button
            aria-label={`${relationship.label} 종료 위치 이동`}
            className={getAnchorControlClass(cardinalityVariant, "target")}
            style={{
              left: cardinalityVariant === "icon" ? route.targetCardinality.x : targetPoint.x,
              top: cardinalityVariant === "icon" ? route.targetCardinality.y : targetPoint.y,
            }}
            title="종료 위치 이동"
            type="button"
            onPointerDown={startAnchorDrag(relationship.id, "target")}
          />
          {route.isOrthogonal ? (
            <button
              aria-label={`${relationship.label} 꺾임 위치 이동`}
              className="nodrag nopan pointer-events-auto absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent bg-surface shadow-sm hover:bg-accent-muted"
              style={{
                left: route.control.x,
                top: route.control.y,
              }}
              title="꺾임 위치 이동"
              type="button"
              onPointerDown={startBendDrag(relationship, route)}
            />
          ) : null}
        </div>
      ))}
    </ViewportPortal>
  );
}

function getAnchorControlClass(variant: "text" | "icon", endpoint: "source" | "target") {
  if (variant === "icon") {
    return "nodrag nopan pointer-events-auto absolute size-9 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full bg-transparent opacity-0 active:cursor-grabbing";
  }

  const colorClass = endpoint === "source" ? "border-accent hover:bg-accent-muted" : "border-warning hover:bg-warning-muted";

  return `nodrag nopan pointer-events-auto absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${colorClass} bg-surface shadow-sm`;
}

function CardinalityIconMarker({ side, type, x, y }: { side: AnchorSide; type: string; x: number; y: number }) {
  const rotation = getMarkerRotation(side);

  return (
    <g
      aria-label={`${type} 관계 표기`}
      data-cardinality-marker={type}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={`translate(${x} ${y}) rotate(${rotation})`}
      vectorEffect="non-scaling-stroke"
    >
      <MarkerGlyph stroke="var(--surface)" strokeWidth={7} type={type} />
      <MarkerGlyph stroke="var(--text-primary)" strokeWidth={2.3} type={type} />
    </g>
  );
}

function MarkerGlyph({ stroke, strokeWidth, type }: { stroke: string; strokeWidth: number; type: string }) {
  const many = type === "N" || type === "M";

  return (
    <g stroke={stroke} strokeWidth={strokeWidth}>
      <path d="M -10 0 L 0 0" opacity={strokeWidth > 3 ? 1 : 0.75} />
      {many ? (
        <>
          <path d="M 0 0 L 13 -8" />
          <path d="M 0 0 L 13 0" />
          <path d="M 0 0 L 13 8" />
          {type === "M" ? <circle cx={18} cy={0} fill="var(--surface)" r={3.8} /> : null}
        </>
      ) : (
        <>
          <path d="M 4 -8 L 4 8" />
          <path d="M 11 -8 L 11 8" />
        </>
      )}
    </g>
  );
}

function getMarkerRotation(side: AnchorSide) {
  if (side === "left") {
    return 180;
  }

  if (side === "top") {
    return -90;
  }

  if (side === "bottom") {
    return 90;
  }

  return 0;
}

function getAnchorPoint(table: PositionedSampleTable, anchor: TableAnchor) {
  if (anchor.side === "top") {
    return {
      x: table.x + table.width * anchor.ratio,
      y: table.y,
    };
  }

  if (anchor.side === "bottom") {
    return {
      x: table.x + table.width * anchor.ratio,
      y: table.y + table.height,
    };
  }

  if (anchor.side === "left") {
    return {
      x: table.x,
      y: table.y + table.height * anchor.ratio,
    };
  }

  return {
    x: table.x + table.width,
    y: table.y + table.height * anchor.ratio,
  };
}

function getClosestTableAnchor(point: { x: number; y: number }, tableById: Map<string, PositionedSampleTable>): TableAnchor | null {
  let closest: (TableAnchor & { distance: number }) | null = null;

  for (const table of tableById.values()) {
    const candidates: (TableAnchor & { distance: number })[] = [
      {
        distance: Math.abs(point.y - table.y),
        ratio: clamp((point.x - table.x) / table.width, 0, 1),
        side: "top",
        tableId: table.id,
      },
      {
        distance: Math.abs(point.x - (table.x + table.width)),
        ratio: clamp((point.y - table.y) / table.height, 0, 1),
        side: "right",
        tableId: table.id,
      },
      {
        distance: Math.abs(point.y - (table.y + table.height)),
        ratio: clamp((point.x - table.x) / table.width, 0, 1),
        side: "bottom",
        tableId: table.id,
      },
      {
        distance: Math.abs(point.x - table.x),
        ratio: clamp((point.y - table.y) / table.height, 0, 1),
        side: "left",
        tableId: table.id,
      },
    ];

    for (const candidate of candidates) {
      if (!closest || candidate.distance < closest.distance) {
        closest = candidate;
      }
    }
  }

  return closest
    ? {
        ratio: Number(closest.ratio.toFixed(3)),
        side: closest.side,
        tableId: closest.tableId,
      }
    : null;
}

function getOrthogonalRoute(
  start: { x: number; y: number },
  end: { x: number; y: number },
  sourceSide: AnchorSide,
  targetSide: AnchorSide,
  bendRatio: number,
) {
  const exitGap = 28;
  const startExit = getExitPoint(start, sourceSide, exitGap);
  const endExit = getExitPoint(end, targetSide, exitGap);
  const axis = sourceSide === "top" || sourceSide === "bottom" || targetSide === "top" || targetSide === "bottom" ? "vertical" : "horizontal";
  const aligned = axis === "horizontal" ? Math.abs(start.y - end.y) < 6 : Math.abs(start.x - end.x) < 6;

  if (aligned) {
    return {
      axis,
      bendEnd: end.x,
      bendStart: start.x,
      control: {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      },
      end,
      isOrthogonal: false,
      label: {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      },
      path: `M ${start.x},${start.y} L ${end.x},${end.y}`,
      sourceCardinality: getCardinalityPoint(start, sourceSide),
      start,
      targetCardinality: getCardinalityPoint(end, targetSide),
    };
  }

  if (axis === "horizontal") {
    const bendX = startExit.x + (endExit.x - startExit.x) * bendRatio;

    return {
      axis,
      bendEnd: endExit.x,
      bendStart: startExit.x,
      control: {
        x: bendX,
        y: (startExit.y + endExit.y) / 2,
      },
      end,
      isOrthogonal: true,
      label: {
        x: bendX,
        y: (startExit.y + endExit.y) / 2,
      },
      path: `M ${start.x},${start.y} L ${startExit.x},${startExit.y} L ${bendX},${startExit.y} L ${bendX},${endExit.y} L ${endExit.x},${endExit.y} L ${end.x},${end.y}`,
      sourceCardinality: getCardinalityPoint(start, sourceSide),
      start,
      targetCardinality: getCardinalityPoint(end, targetSide),
    };
  }

  const bendY = startExit.y + (endExit.y - startExit.y) * bendRatio;

  return {
    axis,
    bendEnd: endExit.y,
    bendStart: startExit.y,
    control: {
      x: (startExit.x + endExit.x) / 2,
      y: bendY,
    },
    end,
    isOrthogonal: true,
    label: {
      x: (startExit.x + endExit.x) / 2,
      y: bendY,
    },
    path: `M ${start.x},${start.y} L ${startExit.x},${startExit.y} L ${startExit.x},${bendY} L ${endExit.x},${bendY} L ${endExit.x},${endExit.y} L ${end.x},${end.y}`,
    sourceCardinality: getCardinalityPoint(start, sourceSide),
    start,
    targetCardinality: getCardinalityPoint(end, targetSide),
  };
}

function getCardinalityLabels(label: CustomRelationship["label"]) {
  if (label === "1:1") {
    return { source: "1", target: "1" };
  }

  if (label === "N:M") {
    return { source: "N", target: "M" };
  }

  return { source: "1", target: "N" };
}

function getCardinalityPoint(point: { x: number; y: number }, side: string) {
  const gap = 16;

  if (side === "top") {
    return { x: point.x, y: point.y - gap };
  }

  if (side === "bottom") {
    return { x: point.x, y: point.y + gap + 4 };
  }

  if (side === "left") {
    return { x: point.x - gap, y: point.y + 4 };
  }

  return { x: point.x + gap, y: point.y + 4 };
}

function getExitPoint(point: { x: number; y: number }, side: string, distance: number) {
  if (side === "top") {
    return { x: point.x, y: point.y - distance };
  }

  if (side === "bottom") {
    return { x: point.x, y: point.y + distance };
  }

  if (side === "left") {
    return { x: point.x - distance, y: point.y };
  }

  return { x: point.x + distance, y: point.y };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
