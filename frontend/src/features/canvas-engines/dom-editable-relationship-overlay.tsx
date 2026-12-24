"use client";

import type React from "react";
import type { CustomRelationship, PositionedSampleTable, TableAnchor } from "@/features/canvas-engines/custom-anchor-canvas-sample";

type EditableRelationshipOverlayProps = {
  containerRef: React.RefObject<HTMLElement | null>;
  relationships: CustomRelationship[];
  tableById: Map<string, PositionedSampleTable>;
  onAnchorChange: (edgeId: string, endpoint: "source" | "target", anchor: TableAnchor) => void;
  onBendChange: (edgeId: string, bendRatio: number) => void;
};

export function DomEditableRelationshipOverlay({
  containerRef,
  relationships,
  tableById,
  onAnchorChange,
  onBendChange,
}: EditableRelationshipOverlayProps) {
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

  function getPointerPoint(event: PointerEvent) {
    const rect = containerRef.current?.getBoundingClientRect();

    if (!rect) {
      return null;
    }

    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  function startAnchorDrag(edgeId: string, endpoint: "source" | "target") {
    return (event: React.PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();

      function moveAnchor(pointerEvent: PointerEvent) {
        const point = getPointerPoint(pointerEvent);

        if (!point) {
          return;
        }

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

      function moveBend(pointerEvent: PointerEvent) {
        const point = getPointerPoint(pointerEvent);

        if (!point) {
          return;
        }

        const nextRatio =
          route.axis === "horizontal"
            ? (point.x - route.start.x) / (route.end.x - route.start.x || 1)
            : (point.y - route.start.y) / (route.end.y - route.start.y || 1);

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
    <div className="pointer-events-none absolute inset-0 z-10">
      <svg className="absolute inset-0 h-full w-full overflow-visible">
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
            className="pointer-events-auto absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-surface shadow-sm hover:bg-accent-muted"
            style={{
              left: sourcePoint.x,
              top: sourcePoint.y,
            }}
            title="시작 위치 이동"
            type="button"
            onPointerDown={startAnchorDrag(relationship.id, "source")}
          />
          <button
            aria-label={`${relationship.label} 종료 위치 이동`}
            className="pointer-events-auto absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-warning bg-surface shadow-sm hover:bg-warning-muted"
            style={{
              left: targetPoint.x,
              top: targetPoint.y,
            }}
            title="종료 위치 이동"
            type="button"
            onPointerDown={startAnchorDrag(relationship.id, "target")}
          />
          {route.isOrthogonal ? (
            <button
              aria-label={`${relationship.label} 꺾임 위치 이동`}
              className="pointer-events-auto absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent bg-surface shadow-sm hover:bg-accent-muted"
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
    </div>
  );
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
  sourceSide: string,
  targetSide: string,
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
