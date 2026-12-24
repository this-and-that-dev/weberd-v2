"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Database, FolderTree, Info, UserPlus } from "lucide-react";
import type { DbmsType } from "@prisma/client";
import { DbmsSelectField } from "@/features/projects/dbms-select-field";
import { NewProjectMemberSetupField } from "@/features/projects/new-project-member-setup-field";
import { createProjectAction } from "@/server/actions/platform";

type NewProjectFormProps = {
  errorMessage?: string;
  selectableMembers: {
    id: string;
    name: string;
    email: string;
  }[];
};

export function NewProjectForm({ errorMessage, selectableMembers }: NewProjectFormProps) {
  const [selectedDbms, setSelectedDbms] = useState<DbmsType | "">("");

  return (
    <section className="w-full max-w-5xl overflow-hidden rounded-lg border border-border-subtle bg-surface">
      <div className="border-b border-border-subtle px-5 py-4">
        <Link
          className="mb-4 inline-flex h-8 items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary"
          href="/"
        >
          <ArrowLeft size={14} aria-hidden />
          대시보드로 돌아가기
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">새 프로젝트</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-text-secondary">
              프로젝트는 DBMS, 멤버, 업무 폴더, ERD를 관리하는 최상위 작업 공간입니다.
            </p>
          </div>
          <div className="rounded-md border border-[var(--info-border)] bg-[var(--info-bg)] px-3 py-2 text-xs font-semibold text-[var(--info-text)]">
            생성자는 자동으로 소유자가 됩니다.
          </div>
        </div>
      </div>

      {errorMessage ? (
        <p className="mx-5 mt-5 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">
          {errorMessage}
        </p>
      ) : null}

      <form action={createProjectAction} className="space-y-6 p-5">
        <div className="grid gap-6 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5 lg:rounded-md lg:border lg:border-border-subtle lg:p-4">
            <DbmsSelectField onChange={setSelectedDbms} />
            <p className="rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden">
              생성 후 DBMS는 변경할 수 없습니다.
            </p>

            <label className="block">
              <span className="text-sm font-semibold">
                프로젝트명 <span className="text-red-600">*</span>
              </span>
              <input
                className="mt-2 h-11 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
                maxLength={80}
                name="name"
                placeholder="예: Acme Commerce"
                aria-required
                required
              />
              <span className="mt-1 block text-xs text-text-muted">
                대시보드와 프로젝트 상세 화면에 표시되는 이름입니다.
              </span>
            </label>

            <label className="block">
              <span className="text-sm font-semibold">설명</span>
              <textarea
                className="mt-2 min-h-28 w-full resize-y rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
                name="description"
                placeholder="프로젝트의 서비스, 도메인, 관리 범위를 적어주세요."
              />
              <span className="mt-1 block text-xs text-text-muted">
                선택 입력값이며, 나중에 프로젝트 설정에서 수정할 수 있습니다.
              </span>
            </label>
            <p className="rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden">
              업무 폴더는 프로젝트 생성 후 빈 상태에서 직접 만듭니다.
            </p>

            <NewProjectMemberSetupField members={selectableMembers} />
            <p className="rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden">
              추가한 회원은 현재 멤버로 등록됩니다.
            </p>
          </div>

          <aside className="hidden space-y-3 rounded-md border border-border-subtle p-4 lg:block">
            <h2 className="text-sm font-semibold">설명</h2>

            <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Database size={16} aria-hidden />
                DBMS 선택 기준
              </div>
              <p className="mt-2 text-xs leading-5 text-text-secondary">
                생성 후 DBMS는 MVP에서 변경할 수 없습니다. 타입 변환과 검증 재실행이 필요한 작업이기 때문입니다.
              </p>
            </div>

            <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <FolderTree size={16} aria-hidden />
                업무 폴더
              </div>
              <p className="mt-2 text-xs leading-5 text-text-secondary">
                프로젝트 생성 시 기본 업무 폴더는 자동 생성하지 않습니다. 생성 후 빈 상태에서 첫 업무 폴더를 직접 만듭니다.
              </p>
            </div>

            <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <UserPlus size={16} aria-hidden />
                멤버 권한
              </div>
              <p className="mt-2 text-xs leading-5 text-text-secondary">
                새 멤버는 현재 멤버로 추가됩니다. 소유자 추가와 소유권 이전은 MVP에서 제공하지 않습니다.
              </p>
            </div>

            <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Info size={16} aria-hidden />
                생성 후 이동
              </div>
              <p className="mt-2 text-xs leading-5 text-text-secondary">
                생성이 완료되면 프로젝트 상세 화면으로 이동하고, 현재 사용자는 소유자로 등록됩니다.
              </p>
            </div>
          </aside>
        </div>

        <div className="flex flex-col items-stretch justify-end gap-3 border-t border-border-subtle pt-4 sm:flex-row sm:items-center">
          <p className="rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden sm:mr-auto">
            생성이 완료되면 프로젝트 상세 화면으로 이동합니다.
          </p>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
            disabled={!selectedDbms}
            type="submit"
          >
            프로젝트 생성
          </button>
        </div>
      </form>
    </section>
  );
}
