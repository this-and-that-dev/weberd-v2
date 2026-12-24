"use client";

import { RotateCcw, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DbmsBadge } from "@/components/ui/dbms-badge";
import type { dbmsLabel } from "@/lib/format/domain";
import { permanentlyDeleteProjectAction, restoreProjectAction } from "@/server/actions/platform";

export type DeletedDashboardProject = {
  dbmsType: keyof typeof dbmsLabel;
  deletedAt: string;
  deletedByName: string | null;
  description: string | null;
  folderCount: number;
  id: string;
  memberCount: number;
  name: string;
};

export function DashboardTrashSection({
  deletedProjects,
}: {
  deletedProjects: DeletedDashboardProject[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(deletedProjects);
  const [pendingProjectId, setPendingProjectId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<DeletedDashboardProject | null>(null);
  const [confirmName, setConfirmName] = useState("");
  const [feedback, setFeedback] = useState<{ message: string; tone: "error" | "success" } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore(project: DeletedDashboardProject) {
    setFeedback(null);
    setPendingProjectId(project.id);

    startTransition(async () => {
      const result = await restoreProjectAction(project.id);
      setPendingProjectId(null);

      if (!result.ok) {
        setFeedback({ message: result.message, tone: "error" });
        return;
      }

      setItems((prev) => prev.filter((item) => item.id !== project.id));
      setFeedback({ message: result.message, tone: "success" });
      router.refresh();
    });
  }

  function openPermanentDeleteModal(project: DeletedDashboardProject) {
    setFeedback(null);
    setConfirmTarget(project);
    setConfirmName("");
  }

  function handlePermanentDelete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmTarget) {
      return;
    }

    const target = confirmTarget;
    setFeedback(null);
    setPendingProjectId(target.id);

    startTransition(async () => {
      const result = await permanentlyDeleteProjectAction(target.id, confirmName);
      setPendingProjectId(null);

      if (!result.ok) {
        setFeedback({ message: result.message, tone: "error" });
        return;
      }

      setItems((prev) => prev.filter((item) => item.id !== target.id));
      setConfirmTarget(null);
      setConfirmName("");
      setFeedback({ message: result.message, tone: "success" });
      router.refresh();
    });
  }

  return (
    <div className="p-4">
      {feedback ? (
        <div
          className={`mb-4 rounded-md border px-3 py-2 text-sm ${
            feedback.tone === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
          role={feedback.tone === "error" ? "alert" : "status"}
        >
          {feedback.message}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="rounded-md border border-border-subtle bg-surface-muted px-4 py-6 text-center">
          <p className="text-sm font-semibold text-text-primary">휴지통이 비어 있습니다.</p>
          <p className="mt-1 text-sm text-text-secondary">
            소유자가 삭제한 프로젝트는 휴지통에 보관되며, 여기에서 복구하거나 영구 삭제할 수 있습니다.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border-subtle">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-muted text-xs font-semibold text-text-secondary">
                <th className="px-4 py-3">프로젝트</th>
                <th className="px-4 py-3">DBMS</th>
                <th className="px-4 py-3">구성</th>
                <th className="px-4 py-3">삭제 일시</th>
                <th className="px-4 py-3 text-right">작업</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {items.map((project) => {
                const isRowBusy = isPending && pendingProjectId === project.id;
                return (
                  <tr className="h-14 transition hover:bg-surface-muted/70" key={project.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-text-primary">{project.name}</p>
                      <p className="mt-0.5 truncate text-xs text-text-muted">
                        {project.description || "설명이 없습니다."}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <DbmsBadge dbmsType={project.dbmsType} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-text-secondary">
                      업무 폴더 {project.folderCount}개 · 멤버 {project.memberCount}명
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-text-secondary">
                      <p>{project.deletedAt}</p>
                      {project.deletedByName ? (
                        <p className="text-text-muted">삭제자: {project.deletedByName}</p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-border-subtle bg-surface px-2.5 text-xs font-medium text-text-primary hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={isRowBusy}
                          onClick={() => handleRestore(project)}
                          type="button"
                        >
                          <RotateCcw aria-hidden size={13} />
                          <span>{isRowBusy ? "처리 중" : "복구"}</span>
                        </button>
                        <button
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 bg-surface px-2.5 text-xs font-medium text-danger hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={isRowBusy}
                          onClick={() => openPermanentDeleteModal(project)}
                          type="button"
                        >
                          <Trash2 aria-hidden size={13} />
                          <span>영구 삭제</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {confirmTarget ? (
        <div
          aria-labelledby="permanent-delete-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
        >
          <div className="w-full max-w-md rounded-md border border-border-subtle bg-surface p-5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-bold text-text-primary" id="permanent-delete-title">
                프로젝트 영구 삭제 확인
              </h3>
              <button
                aria-label="닫기"
                className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-surface-muted"
                onClick={() => setConfirmTarget(null)}
                type="button"
              >
                <X aria-hidden size={16} />
              </button>
            </div>
            <p className="mt-2 text-sm text-text-secondary">
              <strong className="font-semibold text-text-primary">{confirmTarget.name}</strong> 프로젝트와 포함된
              모든 업무 폴더, ERD, 테이블, 변경 이력이 영구 삭제되며 복구할 수 없습니다.
            </p>
            <form className="mt-4 space-y-3" onSubmit={handlePermanentDelete}>
              <label className="block text-xs font-medium text-text-secondary">
                삭제를 확정하려면 프로젝트명 <strong className="text-text-primary">{confirmTarget.name}</strong>을(를)
                입력하세요.
                <input
                  autoFocus
                  className="mt-1.5 h-10 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm text-text-primary"
                  onChange={(event) => setConfirmName(event.target.value)}
                  placeholder={confirmTarget.name}
                  value={confirmName}
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  className="h-9 rounded-md border border-border-subtle bg-surface px-3 text-sm font-medium text-text-primary hover:bg-surface-muted"
                  onClick={() => setConfirmTarget(null)}
                  type="button"
                >
                  취소
                </button>
                <button
                  className="h-9 rounded-md bg-danger px-3 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={isPending || confirmName.trim() !== confirmTarget.name}
                  type="submit"
                >
                  {isPending ? "삭제 중" : "영구 삭제"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
