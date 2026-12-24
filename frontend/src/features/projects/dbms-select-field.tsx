"use client";

import type { DbmsType } from "@prisma/client";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { dbmsLabel, dbmsLogoSrc } from "@/lib/format/domain";

const dbmsOptions: DbmsType[] = [
  "ORACLE",
  "POSTGRESQL",
  "MYSQL",
  "MARIADB",
  "CLICKHOUSE",
];

type DbmsSelectFieldProps = {
  onChange?: (dbmsType: DbmsType | "") => void;
};

export function DbmsSelectField({ onChange }: DbmsSelectFieldProps = {}) {
  const [selectedDbms, setSelectedDbms] = useState<DbmsType | "">("");
  const [open, setOpen] = useState(false);
  const [isTouched, setIsTouched] = useState(false);
  const containerRef = useRef<HTMLLabelElement | null>(null);

  function selectDbms(nextDbms: DbmsType) {
    setSelectedDbms(nextDbms);
    setIsTouched(true);
    onChange?.(nextDbms);
    setOpen(false);
  }

  useEffect(() => {
    function closeIfOutside(event: MouseEvent) {
      const clickedElement = event.target as Node | null;

      if (!open || !containerRef.current || !clickedElement) {
        return;
      }

      if (!containerRef.current.contains(clickedElement)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", closeIfOutside);

    return () => {
      document.removeEventListener("mousedown", closeIfOutside);
    };
  }, [open]);

  return (
    <label className="relative block" ref={containerRef}>
      <span className="text-sm font-semibold">
        DBMS <span className="text-red-600">*</span>
      </span>
      <div className="mt-2">
        <button
          aria-label="DBMS 선택"
          onBlur={() => setIsTouched(true)}
          onFocus={() => setIsTouched(false)}
          className="flex h-11 w-full items-center justify-between gap-2 rounded-md border border-border-subtle bg-surface px-3 text-left text-sm"
          onClick={() => setOpen((currentOpen) => !currentOpen)}
          type="button"
        >
          <div className="flex items-center gap-2">
            {selectedDbms ? (
              <>
                <span className="inline-flex size-5 items-center justify-center rounded-sm bg-[var(--logo-tile-bg)]">
                  <Image alt="" height={16} src={dbmsLogoSrc[selectedDbms]} width={16} />
                </span>
                <span>{dbmsLabel[selectedDbms]}</span>
              </>
            ) : (
              <span className="text-text-muted">DBMS를 선택하세요</span>
            )}
          </div>
          <ChevronDown className={`shrink-0 transition ${open ? "rotate-180" : ""}`} size={16} />
        </button>

        {open ? (
          <div className="absolute left-0 right-0 top-full z-10 mt-2 max-h-52 overflow-auto rounded-md border border-border-subtle bg-surface shadow-sm">
            {dbmsOptions.map((dbmsType) => (
              <button
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-surface-muted"
                key={dbmsType}
                onMouseDown={() => selectDbms(dbmsType)}
                type="button"
              >
                <div className="flex items-center gap-2">
                  <span className="inline-flex size-5 items-center justify-center rounded-sm bg-[var(--logo-tile-bg)]">
                    <Image alt="" height={16} src={dbmsLogoSrc[dbmsType]} width={16} />
                  </span>
                  <span>{dbmsLabel[dbmsType]}</span>
                </div>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <input
        aria-invalid={!selectedDbms}
        className="sr-only"
        name="dbmsType"
        readOnly
        required
        type="text"
        value={selectedDbms}
      />
      {!selectedDbms && isTouched ? <p className="mt-1 text-xs text-red-600">DBMS를 선택해 주세요.</p> : null}
      <span className="mt-1 block text-xs text-text-muted">
        DBMS는 컬럼 타입 후보와 검증 기준으로 사용됩니다.
      </span>
    </label>
  );
}
