"use client";

import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import {
  AlignHorizontalJustifyCenter,
  ArrowLeft,
  Columns3,
  Grip,
  Link2,
  Plus,
  Redo2,
  Search,
  Table2,
  Undo2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";
import {
  getNextTableNodeSize,
  tableNodeHeight,
  tableNodeWidth,
} from "@/features/projects/diagram-canvas-view.mjs";

const edges: Edge[] = [
  {
    id: "members-orders",
    source: "members",
    target: "orders",
    animated: false,
    label: "member_id",
    style: { stroke: "#64748B" },
  },
  {
    id: "orders-items",
    source: "orders",
    target: "order_items",
    label: "order_id",
    style: { stroke: "#2563EB" },
  },
];

const tableList = [
  { name: "orders", count: 9, state: "선택됨" },
  { name: "order_items", count: 8, state: "관계 2개" },
  { name: "members", count: 11, state: "관계 1개" },
  { name: "payments", count: 7, state: "관계 없음" },
];

export function ErdEditorPreview() {
  const [nodeSizes, setNodeSizes] = useState<Record<string, { width: number; height: number }>>({});
  const [activeResize, setActiveResize] = useState<{
    nodeId: string;
    startHeight: number;
    startWidth: number;
    startX: number;
    startY: number;
  } | null>(null);
  const nodes: Node[] = useMemo(
    () =>
      [
        {
          id: "orders",
          type: "default",
          position: { x: 80, y: 72 },
          columns: ["id PK", "member_id FK", "status", "total_price"],
        },
        {
          id: "order_items",
          type: "default",
          position: { x: 390, y: 176 },
          columns: ["id PK", "order_id FK", "product_id FK", "quantity"],
        },
        {
          id: "members",
          type: "default",
          position: { x: 390, y: 28 },
          columns: ["id PK", "email", "name", "role"],
        },
      ].map((node) => {
        const size = nodeSizes[node.id] ?? { width: tableNodeWidth, height: Math.max(tableNodeHeight, 170) };

        return {
          id: node.id,
          type: node.type,
          position: node.position,
          data: {
            label: (
              <TableNode
                title={node.id}
                columns={node.columns}
                onResizeStart={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setActiveResize({
                    nodeId: node.id,
                    startHeight: size.height,
                    startWidth: size.width,
                    startX: event.clientX,
                    startY: event.clientY,
                  });
                }}
                onResizeMove={(event) => {
                  const current = activeResize;

                  if (!current || current.nodeId !== node.id) {
                    return;
                  }

                  event.preventDefault();
                  event.stopPropagation();
                  setNodeSizes((previous) => ({
                    ...previous,
                    [node.id]: getNextTableNodeSize({
                      deltaX: event.clientX - current.startX,
                      deltaY: event.clientY - current.startY,
                      minHeight: 170,
                      startHeight: current.startHeight,
                      startWidth: current.startWidth,
                    }),
                  }));
                }}
                onResizeEnd={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setActiveResize(null);
                }}
              />
            ),
          },
          style: { width: size.width, height: size.height, borderRadius: 8, borderColor: node.id === "orders" ? "#2563EB" : undefined },
        };
      }),
    [activeResize, nodeSizes],
  );

  return (
    <section className="grid min-h-[680px] overflow-hidden rounded-lg border border-border-subtle bg-surface xl:grid-cols-[280px_minmax(0,1fr)_360px]">
      <aside className="flex min-h-0 flex-col border-b border-border-subtle xl:border-b-0 xl:border-r">
        <div className="border-b border-border-subtle p-3">
          <label className="flex h-9 items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm text-text-muted">
            <Search size={16} aria-hidden />
            <span className="sr-only">테이블 검색</span>
            <input
              className="min-w-0 flex-1 bg-transparent text-text-primary outline-none placeholder:text-text-muted"
              placeholder="테이블 검색"
              type="search"
            />
          </label>
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-md bg-surface-muted p-1 text-xs">
            {["전체", "관계 없음", "최근"].map((filter, index) => (
              <button
                className={`h-8 rounded-md px-2 font-medium ${
                  index === 0 ? "bg-surface text-text-primary shadow-sm" : "text-text-secondary"
                }`}
                key={filter}
                type="button"
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2">
          <h2 className="text-sm font-semibold">테이블</h2>
          <button
            aria-label="새 테이블"
            className="inline-flex size-8 items-center justify-center rounded-md bg-accent text-white hover:bg-blue-700"
            type="button"
          >
            <Plus size={16} aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {tableList.map((table) => (
            <button
              className={`flex w-full items-center gap-3 border-b border-border-subtle px-3 py-3 text-left hover:bg-surface-muted ${
                table.name === "orders" ? "bg-accent-muted" : ""
              }`}
              key={table.name}
              type="button"
            >
              <Table2 size={17} className="shrink-0 text-text-secondary" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{table.name}</span>
                <span className="block text-xs text-text-muted">컬럼 {table.count}개 · {table.state}</span>
              </span>
            </button>
          ))}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <div className="flex min-h-12 flex-wrap items-center gap-2 border-b border-border-subtle px-3 py-2">
          <IconButton label="뒤로 가기">
            <ArrowLeft size={16} aria-hidden />
          </IconButton>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">Acme Commerce / 주문 / 주문 도메인 ERD</p>
            <p className="text-xs text-text-muted">
              자동 저장됨 · 마지막 저장 1분 전
            </p>
          </div>
          <Badge tone="green">편집 가능</Badge>
          <IconButton label="실행 취소">
            <Undo2 size={16} aria-hidden />
          </IconButton>
          <IconButton label="다시 실행">
            <Redo2 size={16} aria-hidden />
          </IconButton>
          <IconButton label="자동 정렬" active>
            <AlignHorizontalJustifyCenter size={16} aria-hidden />
          </IconButton>
        </div>

        <div className="min-h-[460px] flex-1 bg-[linear-gradient(90deg,var(--canvas-grid)_1px,transparent_1px),linear-gradient(180deg,var(--canvas-grid)_1px,transparent_1px)] bg-[size:24px_24px]">
          <ReactFlow
            defaultNodes={nodes}
            defaultEdges={edges}
            fitView
            minZoom={0.4}
            maxZoom={1.8}
          >
            <Background color="#E2E8F0" gap={24} />
            <MiniMap pannable zoomable nodeColor="#DBEAFE" />
            <Controls position="bottom-left" />
          </ReactFlow>
        </div>
      </div>

      <aside className="flex min-h-0 flex-col border-t border-border-subtle xl:border-l xl:border-t-0">
        <div className="border-b border-border-subtle px-4 py-3">
          <h2 className="text-sm font-semibold">속성</h2>
          <p className="mt-1 text-xs text-text-muted">선택한 테이블과 컬럼 정보</p>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4">
          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-semibold text-text-secondary">테이블명</span>
              <input
                className="mt-1 h-9 w-full rounded-md border border-border-subtle px-3 text-sm outline-none focus:border-accent"
                defaultValue="orders"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-text-secondary">설명</span>
              <textarea
                className="mt-1 min-h-20 w-full rounded-md border border-border-subtle px-3 py-2 text-sm outline-none focus:border-accent"
                defaultValue="고객 주문의 상태, 금액, 주문 시점을 관리한다."
              />
            </label>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">컬럼</h3>
                <button
                  className="inline-flex h-8 items-center gap-2 rounded-md border border-border-subtle px-2 text-xs font-semibold hover:bg-surface-muted"
                  type="button"
                >
                  <Columns3 size={14} aria-hidden />
                  추가
                </button>
              </div>
              <div className="overflow-hidden rounded-md border border-border-subtle">
                {["id", "member_id", "status", "total_price"].map((column) => (
                  <div
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border-subtle px-3 py-2 last:border-b-0"
                    key={column}
                  >
                    <span className="truncate font-mono text-xs font-medium">{column}</span>
                    <span className="text-xs text-text-muted">
                      {column === "id" ? "PK" : column.endsWith("_id") ? "FK" : "varchar"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Link2 size={15} aria-hidden />
                관계 요약
              </div>
              <p className="mt-1 text-xs text-text-secondary">
                members.id에서 orders.member_id로 연결되고, orders.id는 order_items.order_id를 참조한다.
              </p>
            </div>
          </div>
        </div>
      </aside>
    </section>
  );
}

function TableNode({
  title,
  columns,
  onResizeEnd,
  onResizeMove,
  onResizeStart,
}: {
  title: string;
  columns: string[];
  onResizeEnd: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onResizeMove: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onResizeStart: (event: React.PointerEvent<HTMLButtonElement>) => void;
}) {
  return (
    <div className="relative h-full overflow-hidden rounded-md bg-white text-left">
      <div className="border-b border-border-subtle bg-surface-muted px-3 py-2 text-sm font-semibold text-text-primary">
        {title}
      </div>
      <div className="divide-y divide-border-subtle">
        {columns.map((column) => (
          <div className="flex items-center justify-between gap-3 px-3 py-1.5" key={column}>
            <span className="truncate font-mono text-[11px] font-medium text-text-primary">
              {column.split(" ")[0]}
            </span>
            <span className="shrink-0 text-[11px] text-text-muted">
              {column.split(" ")[1] ?? "text"}
            </span>
          </div>
        ))}
      </div>
      <button
        aria-label={`${title} 테이블 크기 조절`}
        className="nodrag absolute bottom-1 right-1 inline-flex size-5 cursor-nwse-resize items-center justify-center rounded-md border border-border-subtle bg-surface text-text-muted shadow-sm hover:border-accent hover:bg-accent-muted hover:text-accent"
        title="테이블 크기 조절"
        type="button"
        onPointerCancel={onResizeEnd}
        onPointerDown={onResizeStart}
        onPointerMove={onResizeMove}
        onPointerUp={onResizeEnd}
      >
        <Grip size={12} aria-hidden />
      </button>
    </div>
  );
}
