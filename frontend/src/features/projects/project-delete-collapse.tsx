"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

type ProjectDeleteCollapseProps = {
  action: (formData: FormData) => Promise<void>;
  projectId: string;
  projectName: string;
};

export function ProjectDeleteCollapse({
  action,
  projectId,
  projectName,
}: ProjectDeleteCollapseProps) {
  const [confirmName, setConfirmName] = useState("");
  const isConfirmed = confirmName.trim() === projectName;

  return (
    <section className="border-t border-border-subtle p-5">
      <p className="text-sm font-semibold text-[var(--danger-text)]">프로젝트 삭제</p>
      <div className="mt-2 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-4">
        <p className="text-xs font-semibold text-[var(--danger-text)]">주의: 이 작업은 되돌릴 수 없습니다.</p>
        <p className="mt-1 text-xs leading-5 text-[var(--danger-text)]">
          프로젝트를 삭제하면 멤버, 업무 폴더, ERD, 테이블, 관계가 모두 삭제됩니다.
        </p>
        <form action={action} className="mt-3 space-y-2">
          <label className="block text-xs font-semibold text-[var(--danger-text)]">
            삭제를 진행하려면 프로젝트명을 입력하세요
            <div className="mt-1 flex items-center gap-2">
              <input
                onChange={(event) => setConfirmName(event.currentTarget.value)}
                className="h-9 flex-1 rounded-md border border-[var(--danger-border)] bg-surface px-3 text-sm outline-none focus:border-danger"
                value={confirmName}
                name="confirmName"
                required
                placeholder={projectName}
              />
              <button
                disabled={!isConfirmed}
                className={
                  isConfirmed
                    ? "inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-[var(--danger-border)] bg-surface px-3 text-sm font-semibold text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"
                    : "inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 text-sm font-semibold text-[var(--danger-text)] opacity-45 cursor-not-allowed"
                }
                type="submit"
              >
                <Trash2 size={14} aria-hidden />
                프로젝트 삭제
              </button>
            </div>
          </label>
          {confirmName.length > 0 && !isConfirmed ? (
            <p className="mt-1 text-xs text-red-600">입력한 이름이 프로젝트명과 일치하지 않습니다.</p>
          ) : null}
          <input name="projectName" type="hidden" value={projectName} />
          <input name="projectId" type="hidden" value={projectId} />
        </form>
      </div>
    </section>
  );
}
