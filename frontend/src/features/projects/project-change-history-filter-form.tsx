"use client";

import type { FormEvent, ReactNode } from "react";

import { getActionTypeLabel, getTargetTypeLabel } from "@/lib/change-history/format";

export type ProjectChangeHistoryFilters = {
  actionType?: string;
  actorId?: string;
  from?: string;
  targetType?: string;
  to?: string;
};

export type ProjectChangeHistoryFilterOptions = {
  actionTypes: string[];
  actors: {
    email: string;
    id: string;
    name: string | null;
  }[];
  targetTypes: string[];
};

type ProjectChangeHistoryFilterFormProps = {
  filters: ProjectChangeHistoryFilters;
  isSubmitting: boolean;
  onChangeFilter: (field: keyof ProjectChangeHistoryFilters, value: string) => void;
  onReset: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  options: ProjectChangeHistoryFilterOptions;
  projectId: string;
};

// 필터 적용 중에도 선택된 조건이 스켈레톤으로 가려지지 않도록 실제 입력 컨트롤을 그대로 유지한다.
export function ProjectChangeHistoryFilterForm({
  filters,
  isSubmitting,
  onChangeFilter,
  onReset,
  onSubmit,
  options,
  projectId,
}: ProjectChangeHistoryFilterFormProps) {
  return (
    <form
      action={`/projects/${projectId}/history`}
      className="mb-4 grid gap-3 rounded-md border border-border-subtle bg-surface p-3 md:grid-cols-[repeat(5,minmax(0,1fr))_auto]"
      method="get"
      onSubmit={onSubmit}
    >
      <FilterSelect
        label="대상 종류"
        name="targetType"
        onChange={(value) => onChangeFilter("targetType", value)}
        value={filters.targetType ?? ""}
      >
        <option value="">전체</option>
        {options.targetTypes.map((targetType) => (
          <option key={targetType} value={targetType}>
            {getTargetTypeLabel(targetType)}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        label="동작 종류"
        name="actionType"
        onChange={(value) => onChangeFilter("actionType", value)}
        value={filters.actionType ?? ""}
      >
        <option value="">전체</option>
        {options.actionTypes.map((actionType) => (
          <option key={actionType} value={actionType}>
            {getActionTypeLabel(actionType)}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        label="수행자"
        name="actorId"
        onChange={(value) => onChangeFilter("actorId", value)}
        value={filters.actorId ?? ""}
      >
        <option value="">전체</option>
        {options.actors.map((actor) => (
          <option key={actor.id} value={actor.id}>
            {actor.name || actor.email}
          </option>
        ))}
      </FilterSelect>
      <DateInput
        label="시작일"
        name="from"
        onChange={(value) => onChangeFilter("from", value)}
        value={filters.from ?? ""}
      />
      <DateInput
        label="종료일"
        name="to"
        onChange={(value) => onChangeFilter("to", value)}
        value={filters.to ?? ""}
      />
      <div className="flex items-end gap-2">
        <button
          className="h-9 rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          적용
        </button>
        <button
          className="inline-flex h-9 items-center rounded-md border border-border-subtle px-3 text-sm font-semibold hover:bg-surface-muted disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          onClick={onReset}
          type="button"
        >
          초기화
        </button>
      </div>
    </form>
  );
}

function FilterSelect({
  children,
  label,
  name,
  onChange,
  value,
}: {
  children: ReactNode;
  label: string;
  name: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-text-secondary">{label}</span>
      <select
        className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-2 text-sm outline-none focus:border-accent"
        name={name}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {children}
      </select>
    </label>
  );
}

function DateInput({
  label,
  name,
  onChange,
  value,
}: {
  label: string;
  name: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-text-secondary">{label}</span>
      <input
        className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-2 text-sm outline-none focus:border-accent"
        name={name}
        onChange={(event) => onChange(event.target.value)}
        type="date"
        value={value}
      />
    </label>
  );
}
