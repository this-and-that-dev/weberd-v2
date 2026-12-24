"use client";

import { FileCode2 } from "lucide-react";
import { useState } from "react";
import { DdlExportDialog } from "./ddl-export-dialog";
import type { DdlDbmsType, DdlExportTable } from "./ddl-export-types";

const SAMPLE_TABLES: DdlExportTable[] = [
  {
    id: "t1",
    name: "users",
    displayName: "사용자",
    columns: [
      { name: "id", type: "BIGINT", notNull: true, isPrimaryKey: true },
      { name: "email", type: "VARCHAR", length: "255", notNull: true, isPrimaryKey: false },
      { name: "name", type: "VARCHAR", length: "100", notNull: false, isPrimaryKey: false },
      { name: "is_active", type: "BOOLEAN", notNull: true, isPrimaryKey: false, defaultValue: "TRUE" },
      { name: "created_at", type: "TIMESTAMP", notNull: true, isPrimaryKey: false, defaultValue: "CURRENT_TIMESTAMP" },
    ],
  },
  {
    id: "t2",
    name: "orders",
    displayName: "주문",
    columns: [
      { name: "id", type: "BIGINT", notNull: true, isPrimaryKey: true },
      { name: "user_id", type: "BIGINT", notNull: true, isPrimaryKey: false },
      { name: "total_amount", type: "DECIMAL", length: "15", scale: "2", notNull: true, isPrimaryKey: false },
      { name: "status", type: "VARCHAR", length: "50", notNull: true, isPrimaryKey: false },
      { name: "ordered_at", type: "TIMESTAMP", notNull: true, isPrimaryKey: false },
    ],
  },
  {
    id: "t3",
    name: "order_items",
    displayName: "주문 항목",
    columns: [
      { name: "id", type: "BIGINT", notNull: true, isPrimaryKey: true },
      { name: "order_id", type: "BIGINT", notNull: true, isPrimaryKey: false },
      { name: "product_id", type: "BIGINT", notNull: true, isPrimaryKey: false },
      { name: "quantity", type: "INT", notNull: true, isPrimaryKey: false },
      { name: "unit_price", type: "DECIMAL", length: "12", scale: "2", notNull: true, isPrimaryKey: false },
    ],
  },
  {
    id: "t4",
    name: "products",
    displayName: "상품",
    columns: [
      { name: "id", type: "BIGINT", notNull: true, isPrimaryKey: true },
      { name: "sku", type: "VARCHAR", length: "100", notNull: true, isPrimaryKey: false },
      { name: "name", type: "VARCHAR", length: "200", notNull: true, isPrimaryKey: false },
      { name: "description", type: "TEXT", notNull: false, isPrimaryKey: false },
      { name: "price", type: "DECIMAL", length: "12", scale: "2", notNull: true, isPrimaryKey: false },
      { name: "stock", type: "INT", notNull: true, isPrimaryKey: false, defaultValue: "0" },
      { name: "created_at", type: "TIMESTAMP", notNull: true, isPrimaryKey: false, defaultValue: "CURRENT_TIMESTAMP" },
    ],
  },
  {
    id: "t5",
    name: "categories",
    displayName: "카테고리",
    columns: [
      { name: "id", type: "INT", notNull: true, isPrimaryKey: true },
      { name: "parent_id", type: "INT", notNull: false, isPrimaryKey: false },
      { name: "name", type: "VARCHAR", length: "100", notNull: true, isPrimaryKey: false },
      { name: "slug", type: "VARCHAR", length: "120", notNull: true, isPrimaryKey: false },
    ],
  },
  {
    id: "t6",
    name: "product_categories",
    displayName: "상품-카테고리 매핑",
    columns: [
      { name: "product_id", type: "BIGINT", notNull: true, isPrimaryKey: true },
      { name: "category_id", type: "INT", notNull: true, isPrimaryKey: true },
    ],
  },
  {
    id: "t7",
    name: "reviews",
    displayName: "리뷰",
    columns: [
      { name: "id", type: "BIGINT", notNull: true, isPrimaryKey: true },
      { name: "product_id", type: "BIGINT", notNull: true, isPrimaryKey: false },
      { name: "user_id", type: "BIGINT", notNull: true, isPrimaryKey: false },
      { name: "rating", type: "SMALLINT", notNull: true, isPrimaryKey: false },
      { name: "content", type: "TEXT", notNull: false, isPrimaryKey: false },
      { name: "created_at", type: "TIMESTAMP", notNull: true, isPrimaryKey: false, defaultValue: "CURRENT_TIMESTAMP" },
    ],
  },
];

const SAMPLE_DBMS_OPTIONS: { value: DdlDbmsType; label: string }[] = [
  { value: "POSTGRESQL", label: "PostgreSQL" },
  { value: "MYSQL", label: "MySQL" },
  { value: "MARIADB", label: "MariaDB" },
  { value: "ORACLE", label: "Oracle" },
  { value: "CLICKHOUSE", label: "ClickHouse" },
];

export function DdlExportSample() {
  const [open, setOpen] = useState(false);
  const [dbms, setDbms] = useState<DdlDbmsType>("POSTGRESQL");

  return (
    <main className="min-h-screen bg-background px-6 py-8 text-text-primary">
      <div className="mx-auto max-w-3xl">
        <header className="border-b border-border-subtle pb-4">
          <p className="text-sm font-semibold text-accent">Sample</p>
          <h1 className="mt-0.5 text-2xl font-bold">DDL 스크립트 내보내기</h1>
          <p className="mt-1 text-sm text-text-secondary">
            프로젝트의 DB 종류에 따라 DDL 스크립트를 생성합니다. 실제 사용 시에는 프로젝트의 DBMS가 자동으로 전달됩니다.
          </p>
        </header>

        <section className="mt-6 rounded-md border border-border-subtle bg-surface p-5">
          <h2 className="text-sm font-semibold">샘플 프로젝트 설정</h2>

          <div className="mt-3 flex items-center gap-3">
            <label className="text-xs font-medium text-text-secondary" htmlFor="sample-dbms">
              DB 종류 (프로젝트에서 자동 전달됨)
            </label>
            <select
              className="h-8 rounded border border-border-subtle bg-surface px-2 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-accent"
              id="sample-dbms"
              value={dbms}
              onChange={(e) => setDbms(e.target.value as DdlDbmsType)}
            >
              {SAMPLE_DBMS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-md border border-dashed border-border bg-surface-muted px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-text-primary">
                샘플 프로젝트 · 테이블 {SAMPLE_TABLES.length}개
              </p>
              <p className="mt-0.5 text-xs text-text-secondary">
                버튼을 클릭하면 DDL 스크립트 생성 팝업이 열립니다.
              </p>
            </div>
            <button
              className="inline-flex h-8 items-center gap-2 rounded-md bg-accent px-3 text-xs font-semibold text-white hover:bg-blue-700"
              type="button"
              onClick={() => setOpen(true)}
            >
              <FileCode2 size={14} aria-hidden />
              DDL 스크립트 생성
            </button>
          </div>
        </section>
      </div>

      <DdlExportDialog
        dbms={dbms}
        open={open}
        tables={SAMPLE_TABLES}
        onClose={() => setOpen(false)}
      />
    </main>
  );
}
