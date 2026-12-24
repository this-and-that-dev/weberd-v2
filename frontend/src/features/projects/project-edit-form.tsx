"use client";

import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import type { ErdImportPreview } from "@/lib/erd-file-exchange";
import { getImportPreviewBlockingIssueCountForSelection } from "@/lib/erd-file-exchange";
import { MAX_ERD_IMPORT_FILE_SIZE_LABEL } from "@/lib/erd-exchange/limits";
import { dbmsLabel, dbmsLogoSrc } from "@/lib/format/domain";
import { NewProjectMemberSetupField } from "@/features/projects/new-project-member-setup-field";
import { updateProjectAction } from "@/server/actions/platform";
import Image from "next/image";
import { AlertTriangle, Download, FileText, LoaderCircle, Upload, X } from "lucide-react";
import {
  exportProgressSteps,
  getImportProgressMinimumDurationMs,
  getImportProgressPercent,
  getImportProgressStepState,
  getNextImportProgressStepIndex,
  importProgressStepIntervalMs,
  importProgressSteps,
  isLargeImportPreview,
} from "@/features/projects/erd-import-progress";
import {
  ProjectConstraintPolicyCard,
  type ConstraintPolicyRule,
} from "@/features/projects/project-constraint-policy-card";

type EditableMember = {
  image?: string | null;
  id: string;
  name: string | null;
  email: string | null;
};

type SelectableMember = {
  image?: string | null;
  id: string;
  name: string;
  email: string;
};

type ProjectEditFormProps = {
  projectId: string;
  dbmsType: keyof typeof dbmsLogoSrc;
  projectName: string;
  projectDescription: string | null;
  selectableMembers: SelectableMember[];
  initialEditorMembers: EditableMember[];
  constraintNamingRules: ConstraintPolicyRule[];
  error?: string;
  saved?: string;
};

type ImportSelectionState = Record<number, string[]>;

export function ProjectEditForm({
  projectId,
  dbmsType,
  projectName,
  projectDescription,
  selectableMembers,
  initialEditorMembers,
  constraintNamingRules,
  error,
  saved,
}: ProjectEditFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const importPreviewRequestRef = useRef(0);
  const [memberSetupKey, setMemberSetupKey] = useState(0);
  const [exchangeLayer, setExchangeLayer] = useState<"import" | "export" | null>(null);
  const [isImportSubmitting, setIsImportSubmitting] = useState(false);
  const [isExportSubmitting, setIsExportSubmitting] = useState(false);
  const [exportActiveIndex, setExportActiveIndex] = useState(0);
  const [exportError, setExportError] = useState("");
  const [importSourceType, setImportSourceType] = useState<"file" | "ddl">("file");
  const [importFormat, setImportFormat] = useState("");
  const [importDdlText, setImportDdlText] = useState("");
  const [showManualImportFormat, setShowManualImportFormat] = useState(false);
  const [importPreviewStatus, setImportPreviewStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [importPreview, setImportPreview] = useState<ErdImportPreview | null>(null);
  const [importSelection, setImportSelection] = useState<ImportSelectionState>({});
  const [importPreviewError, setImportPreviewError] = useState("");
  const [importSubmitError, setImportSubmitError] = useState("");
  const importSelectionPayload = getImportSelectionPayloadObject(importPreview, importSelection);
  const selectedBlockingImportIssueCount = importPreview
    ? getImportPreviewBlockingIssueCountForSelection(importPreview, importSelectionPayload)
    : 0;
  const hasBlockingImportIssues = selectedBlockingImportIssueCount > 0;

  const handleReset = () => {
    formRef.current?.reset();
    setMemberSetupKey((prev) => prev + 1);
  };

  const openExchangeLayer = (layer: "import" | "export") => {
    setIsImportSubmitting(false);
    setIsExportSubmitting(false);
    setExportActiveIndex(0);
    setExportError("");
    setImportSourceType("file");
    setImportFormat("");
    setImportDdlText("");
    setShowManualImportFormat(false);
    setImportPreviewStatus("idle");
    setImportPreview(null);
    setImportSelection({});
    setImportPreviewError("");
    setImportSubmitError("");
    setExchangeLayer(layer);
  };

  const closeExchangeLayer = () => {
    if (isImportSubmitting || isExportSubmitting) {
      return;
    }

    setExchangeLayer(null);
  };

  const handleExport = async (format: string) => {
    setIsExportSubmitting(true);
    setExportActiveIndex(0);
    setExportError("");

    try {
      const response = await fetch(`/api/projects/${projectId}/erd-export?format=${format}`);
      setExportActiveIndex(1);
      const blob = await response.blob();

      if (!response.ok) {
        const message = await blob.text().then((text) => {
          try {
            const parsed = JSON.parse(text) as { message?: string };
            return parsed.message ?? "내보내기 파일을 생성할 수 없습니다.";
          } catch {
            return "내보내기 파일을 생성할 수 없습니다.";
          }
        });
        throw new Error(message);
      }

      setExportActiveIndex(2);
      const downloadUrl = URL.createObjectURL(blob);
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = getExportFileName(response.headers.get("content-disposition"), format);
      document.body.append(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "내보내기 파일을 생성할 수 없습니다.");
    } finally {
      setIsExportSubmitting(false);
    }
  };

  const resetImportPreviewState = () => {
    setImportFormat("");
    setShowManualImportFormat(false);
    setImportPreviewStatus("idle");
    setImportPreview(null);
    setImportSelection({});
    setImportPreviewError("");
    setImportSubmitError("");
  };

  const runImportPreview = async (
    file: File | null,
    format: string,
    sourceType: "file" | "ddl" = "file",
    ddlText = "",
  ) => {
    const requestId = importPreviewRequestRef.current + 1;
    importPreviewRequestRef.current = requestId;

    if (sourceType === "file" && !file) {
      resetImportPreviewState();
      return;
    }

    if (sourceType === "ddl" && ddlText.trim().length === 0) {
      setImportPreviewStatus("error");
      setImportPreview(null);
      setImportSelection({});
      setImportPreviewError("미리보기할 DDL 문을 입력하세요.");
      setImportSubmitError("");
      return;
    }

    setImportPreviewStatus("loading");
    setImportPreview(null);
    setImportSelection({});
    setImportPreviewError("");
    setImportSubmitError("");

    const previewFormData = new FormData();
    previewFormData.append("sourceType", sourceType);
    previewFormData.append("format", format);
    if (sourceType === "ddl") {
      previewFormData.append("ddlText", ddlText);
    } else if (file) {
      previewFormData.append("file", file);
    }

    try {
      const response = await fetch(`/api/projects/${projectId}/erd-import-preview`, {
        method: "POST",
        body: previewFormData,
      });
      const payload = await response.json().catch(() => ({ message: "미리보기를 생성할 수 없습니다." }));

      if (requestId !== importPreviewRequestRef.current) {
        return;
      }

      if (!response.ok) {
        setImportPreviewStatus("error");
        setImportPreviewError(payload.message ?? "미리보기를 생성할 수 없습니다.");
        if (!format) {
          setShowManualImportFormat(true);
        }
        return;
      }

      const preview = payload as ErdImportPreview;
      setImportPreviewStatus("ready");
      setImportPreview(preview);
      setImportSelection(createDefaultImportSelection(preview));
      setImportFormat(payload.format);
      setShowManualImportFormat(false);
    } catch {
      if (requestId !== importPreviewRequestRef.current) {
        return;
      }

      setImportPreviewStatus("error");
      setImportPreviewError("미리보기를 생성할 수 없습니다.");
    }
  };

  const handleImportSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hasBlockingImportIssues) {
      setImportSubmitError("검증 문제가 있는 테이블을 제외하거나 원본 컬럼명을 수정한 뒤 가져오세요.");
      return;
    }

    const importStartedAt = Date.now();
    setIsImportSubmitting(true);
    setImportSubmitError("");

    try {
      const response = await fetch(`/api/projects/${projectId}/erd-import`, {
        method: "POST",
        body: new FormData(event.currentTarget),
      });
      const payload = await response.json().catch(() => ({ message: "ERD 파일을 가져올 수 없습니다." }));

      if (!response.ok) {
        setImportSubmitError(payload.message ?? "ERD 파일을 가져올 수 없습니다.");
        setIsImportSubmitting(false);
        return;
      }

      const imported = payload as {
        folderId: string;
        importedTableCount: number;
        importWarning?: string;
        projectId: string;
      };
      const params = new URLSearchParams({
        folderId: imported.folderId,
        imported: String(imported.importedTableCount),
      });
      if (imported.importWarning) {
        params.set("importWarning", imported.importWarning);
      }

      await waitForImportProgressCompletion(importStartedAt);
      window.location.assign(`/projects/${imported.projectId}?${params.toString()}`);
    } catch (error) {
      setImportSubmitError(error instanceof Error ? error.message : "ERD 파일을 가져올 수 없습니다.");
      setIsImportSubmitting(false);
    }
  };

  return (
    <>
      {error ? (
        <p className="mx-5 mt-5 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{error}</p>
      ) : null}

      {saved ? (
        <p className="mx-5 mt-5 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-sm text-[var(--success-text)]">
          {saved === "constraint-policy" ? "제약조건 기본 설정을 저장했습니다." : "저장되었습니다."}
        </p>
      ) : null}

      <form action={updateProjectAction} className="space-y-6" ref={formRef}>
        <label className="block">
          <span className="text-sm font-semibold">
            DBMS <span className="text-red-600">*</span>
          </span>
          <div className="mt-2">
                <div className="flex h-11 w-full items-center justify-between gap-2 rounded-md border border-border-subtle bg-surface px-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex size-5 items-center justify-center rounded-sm bg-[var(--logo-tile-bg)]">
                      <Image alt="" height={16} src={dbmsLogoSrc[dbmsType]} width={16} />
                    </span>
                    <span>{dbmsLabel[dbmsType]}</span>
                  </div>
                </div>
          </div>
          <input name="dbmsType" type="hidden" value={dbmsType} />
          <span className="mt-1 block text-xs text-text-muted">DBMS는 컬럼 타입 후보와 검증 기준으로 사용됩니다.</span>
        </label>
        <p className="rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden">
          생성 후 DBMS는 변경할 수 없습니다.
        </p>

        <label className="block">
          <span className="text-sm font-semibold">
            프로젝트명 <span className="text-red-600">*</span>
          </span>
          <input
            className="mt-2 h-11 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
            aria-required="true"
            maxLength={80}
            minLength={1}
            name="name"
            defaultValue={projectName}
            required
          />
          <span className="mt-1 block text-xs text-text-muted">대시보드와 프로젝트 상세 화면에 표시되는 이름입니다.</span>
        </label>

        <label className="block">
          <span className="text-sm font-semibold">설명</span>
          <textarea
            className="mt-2 min-h-28 w-full resize-y rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            defaultValue={projectDescription ?? ""}
            name="description"
            placeholder="프로젝트의 서비스, 도메인, 관리 범위를 적어주세요."
          />
          <span className="mt-1 block text-xs text-text-muted">
            선택 입력값이며, 나중에 프로젝트 설정에서 수정할 수 있습니다.
          </span>
        </label>
        <p className="rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden">
          업무 폴더는 별도 관리 영역에서 변경하세요.
        </p>

        <div>
          <NewProjectMemberSetupField
            key={memberSetupKey}
            initialEditorMembers={initialEditorMembers}
            members={selectableMembers}
            variant="full"
          />
        </div>
        <p className="rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden">
          추가한 회원은 현재 멤버로 등록됩니다.
        </p>

        <input name="projectId" type="hidden" value={projectId} />
        <input name="returnTo" type="hidden" value={`/projects/${projectId}/edit`} />

        <div className="flex flex-col items-stretch justify-end gap-3 border-t border-border-subtle pt-4 sm:flex-row sm:items-center">
          <p className="rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden sm:mr-auto">
            저장 후 프로젝트 상세 화면으로 이동합니다.
          </p>
          <button
            className="inline-flex h-10 items-center rounded-md border border-border-subtle px-4 text-sm font-medium text-text-secondary hover:bg-surface-muted"
            type="reset"
            onClick={handleReset}
          >
            초기화
          </button>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-blue-700"
            type="submit"
          >
            저장
          </button>
        </div>
      </form>

      <ProjectConstraintPolicyCard
        projectId={projectId}
        rules={constraintNamingRules}
      />

      <section className="mt-6 border-t border-border-subtle pt-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold">데이터 교환</h2>
          <p className="text-xs leading-5 text-text-secondary">
            프로젝트 전체 ERD 데이터를 가져오거나 하나의 파일로 내보냅니다.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-blue-700"
            type="button"
            onClick={() => openExchangeLayer("import")}
          >
            <Upload size={16} aria-hidden />
            가져오기
          </button>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border-subtle bg-surface px-4 text-sm font-semibold text-text-secondary hover:bg-surface-muted"
            type="button"
            onClick={() => openExchangeLayer("export")}
          >
            <Download size={16} aria-hidden />
            내보내기
          </button>
        </div>
      </section>

      {exchangeLayer ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4" role="presentation">
          <div
            aria-modal="true"
            className={`w-full ${exchangeLayer === "import" ? "max-w-3xl" : "max-w-xl"} rounded-lg border border-border-subtle bg-surface shadow-xl`}
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold">
                  {exchangeLayer === "import" ? "프로젝트 ERD 가져오기" : "프로젝트 ERD 내보내기"}
                </h2>
                <p className="mt-1 text-sm leading-5 text-text-secondary">
                  {exchangeLayer === "import"
                    ? "파일을 읽어 프로젝트 안에 새 업무 ERD를 생성합니다."
                    : "프로젝트의 업무 ERD들을 하나의 교환 파일로 다운로드합니다."}
                </p>
              </div>
              <button
                type="button"
                aria-label="교환 창 닫기"
                className="mt-0.5 rounded-md p-1 text-text-muted hover:bg-surface-muted"
                onClick={closeExchangeLayer}
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            {exchangeLayer === "import" ? (
              <form
                className="space-y-4 px-5 py-5"
                onSubmit={handleImportSubmit}
              >
                <input name="projectId" type="hidden" value={projectId} />
                <input name="sourceType" type="hidden" value={importSourceType} />
                <input name="ddlText" type="hidden" value={importSourceType === "ddl" ? importDdlText : ""} />

                <input name="format" type="hidden" value={importFormat} />
                <input name="selection" type="hidden" value={getImportSelectionPayload(importPreview, importSelection)} />

                {importSourceType === "file" ? (
                  <label className="block">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        ERD 파일 <span className="text-red-600">*</span>
                      </span>
                      <span
                        aria-label="가져오기 입력 방식"
                        className="inline-flex rounded-full border border-border-subtle bg-surface p-1 shadow-sm"
                        role="group"
                      >
                        <button
                          aria-pressed
                          className="h-8 min-w-16 rounded-full bg-accent px-3 text-xs font-bold text-white shadow-sm"
                          onClick={(event) => event.preventDefault()}
                          type="button"
                          value="file"
                        >
                          파일
                        </button>
                        <button
                          aria-pressed={false}
                          className="h-8 min-w-16 rounded-full px-3 text-xs font-bold text-text-muted transition hover:bg-surface-muted hover:text-text-primary"
                          onClick={(event) => {
                            event.preventDefault();
                            setImportSourceType("ddl");
                            resetImportPreviewState();
                          }}
                          type="button"
                          value="ddl"
                        >
                          DDL
                        </button>
                      </span>
                    </span>
                    <input
                      accept=".xmi,.xml,.json,.sql,.ddl,.txt"
                      className="mt-2 block w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-surface-muted file:px-3 file:py-1.5 file:text-sm file:font-semibold"
                      name="file"
                      onChange={(event) => runImportPreview(event.currentTarget.files?.[0] ?? null, importFormat, "file")}
                      ref={importFileInputRef}
                      required={importSourceType === "file"}
                      type="file"
                    />
                    <span className="mt-1 block text-xs text-text-muted">
                      ERwin XML, CWM XMI, JSON, SQL DDL(.sql, .ddl, .txt)을 자동 판별하며, 기존 ERD는 변경하지 않습니다.
                      <br />
                      최대 {MAX_ERD_IMPORT_FILE_SIZE_LABEL}까지 가져올 수 있습니다.
                    </span>
                  </label>
                ) : (
                  <label className="block">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        DDL 문 <span className="text-red-600">*</span>
                      </span>
                      <span
                        aria-label="가져오기 입력 방식"
                        className="inline-flex rounded-full border border-border-subtle bg-surface p-1 shadow-sm"
                        role="group"
                      >
                        <button
                          aria-pressed={false}
                          className="h-8 min-w-16 rounded-full px-3 text-xs font-bold text-text-muted transition hover:bg-surface-muted hover:text-text-primary"
                          onClick={(event) => {
                            event.preventDefault();
                            setImportSourceType("file");
                            resetImportPreviewState();
                          }}
                          type="button"
                          value="file"
                        >
                          파일
                        </button>
                        <button
                          aria-pressed
                          className="h-8 min-w-16 rounded-full bg-accent px-3 text-xs font-bold text-white shadow-sm"
                          onClick={(event) => event.preventDefault()}
                          type="button"
                          value="ddl"
                        >
                          DDL
                        </button>
                      </span>
                    </span>
                    <textarea
                      className="mt-2 min-h-40 max-h-80 w-full resize-y overflow-auto rounded-md border border-border-subtle bg-surface px-3 py-2 font-mono text-sm outline-none focus:border-accent"
                      name="ddlTextInput"
                      onChange={(event) => {
                        setImportDdlText(event.currentTarget.value);
                        resetImportPreviewState();
                      }}
                      placeholder="CREATE TABLE ..."
                      value={importDdlText}
                    />
                    <span className="mt-1 block text-xs text-text-muted">
                      입력한 DDL은 파일 업로드와 같은 미리보기, 선택, 검증 흐름으로 처리됩니다.
                    </span>
                    <button
                      className="mt-2 inline-flex h-9 items-center gap-2 rounded-md border border-border-subtle bg-surface px-3 text-sm font-semibold text-text-secondary hover:bg-surface-muted"
                      onClick={() => runImportPreview(null, "ddl", "ddl", importDdlText)}
                      type="button"
                    >
                      <FileText size={14} aria-hidden />
                      DDL 미리보기
                    </button>
                  </label>
                )}

                {showManualImportFormat ? (
                  <label className="block">
                    <span className="text-sm font-semibold">
                      가져오기 형식 <span className="text-xs font-medium text-text-muted">(자동 판별 실패)</span>
                    </span>
                    <select
                      className="mt-2 h-10 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
                      value={importFormat}
                      onChange={(event) => {
                        const nextFormat = event.currentTarget.value;
                        setImportFormat(nextFormat);
                        runImportPreview(importFileInputRef.current?.files?.[0] ?? null, nextFormat, "file");
                      }}
                    >
                      <option value="">선택</option>
                      <option value="cwm-xmi">CWM XMI</option>
                      <option value="erwin-xml">ERwin XML</option>
                      <option value="json">JSON</option>
                    </select>
                  </label>
                ) : null}

                <ImportPreviewPanel
                  error={importPreviewError}
                  importSelection={importSelection}
                  preview={importPreview}
                  setImportSelection={setImportSelection}
                  status={importPreviewStatus}
                />

                <ImportProgressPanel error={importSubmitError} pending={isImportSubmitting} />

                <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-4">
                  <ImportSubmitControls
                    pending={isImportSubmitting}
                    disabled={importPreviewStatus !== "ready"}
                    blockingIssueCount={selectedBlockingImportIssueCount}
                  />
                </div>
              </form>
            ) : (
              <div className="px-5 py-5">
                <p className="text-sm leading-6 text-text-secondary">
                  프로젝트 전체 데이터를 선택한 형식의 파일로 내보냅니다. CWM XMI와 ERwin XML은 업무 폴더를 직접 표현하지 못하므로 하나의 ERD 문서로 묶어 생성합니다.
                </p>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  {[
                    ["cwm-xmi", "CWM XMI"],
                    ["erwin-xml", "ERwin XML"],
                    ["json", "JSON"],
                  ].map(([format, label]) => (
                    <button
                      className="inline-flex h-10 items-center justify-center gap-1 rounded-md border border-border-subtle bg-surface px-3 text-sm font-semibold text-text-secondary hover:bg-surface-muted disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-muted"
                      disabled={isExportSubmitting}
                      key={format}
                      onClick={() => handleExport(format)}
                      type="button"
                    >
                      {isExportSubmitting ? <LoaderCircle size={14} aria-hidden className="animate-spin" /> : <Download size={14} aria-hidden />}
                      {label}
                    </button>
                  ))}
                </div>
                <ExportProgressPanel
                  activeIndex={exportActiveIndex}
                  error={exportError}
                  pending={isExportSubmitting}
                />
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

function ExportProgressPanel({
  activeIndex,
  error,
  pending,
}: {
  activeIndex: number;
  error: string;
  pending: boolean;
}) {
  const activeStep = exportProgressSteps[activeIndex];
  const percent = getImportProgressPercent(pending, activeIndex, exportProgressSteps.length);

  if (error) {
    return (
      <div className="mt-4 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">
        <span className="inline-flex items-center gap-2">
          <AlertTriangle aria-hidden size={15} />
          {error}
        </span>
      </div>
    );
  }

  return (
    <div
      aria-live="polite"
      className="mt-4 rounded-lg border border-border-subtle bg-surface-muted/60 px-3 py-3"
      role="status"
    >
      <p className="truncate text-sm font-semibold text-text-primary">
        {pending ? activeStep.label : "내보내기 대기"}
      </p>
      <p className="mt-1 text-xs text-text-secondary">
        {pending ? activeStep.description : "형식을 선택하면 파일 생성 상태가 표시됩니다."}
      </p>
      <div aria-hidden className="mt-2 flex items-center justify-center gap-2 text-[11px]">
        {exportProgressSteps.map((step, index) => {
          const state = getImportProgressStepState(pending, activeIndex, index);
          const isActive = state === "current";
          const isComplete = state === "complete";
          return (
            <span
              className={`h-1.5 flex-1 rounded-full ${
                isComplete || isActive ? "bg-accent" : "bg-border-subtle/80"
              }`}
              key={step.id}
              title={step.label}
            />
          );
        })}
      </div>
      {pending ? (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs leading-4 text-text-secondary">
          <span>진행 단계 {activeIndex + 1}/{exportProgressSteps.length}</span>
          <span>{percent}%</span>
        </div>
      ) : null}
    </div>
  );
}

function ImportPreviewPanel({
  error,
  importSelection,
  preview,
  setImportSelection,
  status,
}: {
  error: string;
  importSelection: ImportSelectionState;
  preview: ErdImportPreview | null;
  setImportSelection: (selection: ImportSelectionState | ((current: ImportSelectionState) => ImportSelectionState)) => void;
  status: "idle" | "loading" | "ready" | "error";
}) {
  const hasBlockingIssues = preview ? preview.blockingIssueCount > 0 : false;
  const defaultPreviewTab = hasBlockingIssues ? "issues" : "data";
  const previewTabKey = `${preview?.fileName ?? ""}:${preview?.blockingIssueCount ?? 0}:${preview?.warningCount ?? 0}`;
  const [selectedPreviewTab, setSelectedPreviewTab] = useState<{ key: string; tab: "data" | "issues" } | null>(null);
  const [activeDocumentIndex, setActiveDocumentIndex] = useState<number | null>(null);
  const activePreviewTab = selectedPreviewTab?.key === previewTabKey ? selectedPreviewTab.tab : defaultPreviewTab;

  if (status === "idle") {
    return null;
  }

  if (status === "loading") {
    return (
      <div className="rounded-md border border-border-subtle bg-surface-muted/60 px-3 py-2 text-sm text-text-secondary">
        <span className="inline-flex items-center gap-2">
          <LoaderCircle aria-hidden className="animate-spin text-accent" size={15} />
          파일 구조를 확인하는 중입니다.
        </span>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">
        <span className="inline-flex items-center gap-2">
          <AlertTriangle aria-hidden size={15} />
          {error}
        </span>
      </div>
    );
  }

  if (!preview) {
    return null;
  }

  const largeImport = isLargeImportPreview(preview);
  const activeDocument = preview.documents.find((document) => document.documentIndex === activeDocumentIndex) ?? preview.documents[0] ?? null;
  const selectedTotals = getImportSelectedTotals(preview, importSelection);
  const toggleImportDocumentSelection = (document: ErdImportPreview["documents"][number]) => {
    setImportSelection((current) => {
      const selectedTableKeys = current[document.documentIndex] ?? document.tableItems.map((table) => table.key);
      return {
        ...current,
        [document.documentIndex]: selectedTableKeys.length > 0 ? [] : document.tableItems.map((table) => table.key),
      };
    });
    setActiveDocumentIndex(document.documentIndex);
  };
  const toggleImportTableSelection = (documentIndex: number, tableKey: string) => {
    setImportSelection((current) => {
      const document = preview.documents.find((item) => item.documentIndex === documentIndex);
      if (!document) {
        return current;
      }

      const selectedTableKeys = current[documentIndex] ?? document.tableItems.map((table) => table.key);
      const nextTableKeys = selectedTableKeys.includes(tableKey)
        ? selectedTableKeys.filter((selectedTableKey) => selectedTableKey !== tableKey)
        : [...selectedTableKeys, tableKey];

      return {
        ...current,
        [documentIndex]: nextTableKeys,
      };
    });
    setActiveDocumentIndex(documentIndex);
  };
  const setDocumentTablesSelected = (document: ErdImportPreview["documents"][number], selected: boolean) => {
    setImportSelection((current) => ({
      ...current,
      [document.documentIndex]: selected ? document.tableItems.map((table) => table.key) : [],
    }));
    setActiveDocumentIndex(document.documentIndex);
  };

  return (
    <div className="rounded-md border border-border-subtle bg-surface px-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <FileText aria-hidden size={15} />
            <span className="truncate">{preview.fileName}</span>
          </p>
          <p className="mt-1 text-xs text-text-muted">
            {formatExchangeLabel(preview.format)} · {preview.dbms} · 업무 {preview.documentCount}개
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs font-semibold text-text-secondary">
          <span className="inline-flex h-6 items-center rounded-full bg-surface-muted px-2">테이블 {preview.totals.tables}</span>
          <span className="inline-flex h-6 items-center rounded-full bg-surface-muted px-2">컬럼 {preview.totals.columns}</span>
          <span className="inline-flex h-6 items-center rounded-full bg-surface-muted px-2">관계 {preview.totals.relationships}</span>
          <span className="inline-flex h-6 items-center rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-2 text-[var(--success-text)]">
            테이블 {selectedTotals.tables}/{preview.totals.tables} 선택
          </span>
          {hasBlockingIssues ? (
            <span className="inline-flex h-6 items-center rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2 text-[var(--danger-text)]">
              차단 오류 {preview.blockingIssueCount}
            </span>
          ) : null}
          {preview.warningCount > 0 ? (
            <span className="inline-flex h-6 items-center rounded-full border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 text-[var(--warning-text)]">
              경고 {preview.warningCount}
            </span>
          ) : null}
        </div>
      </div>

      {hasBlockingIssues ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2 py-1.5 text-xs text-[var(--danger-text)]">
          <span>
            중복 컬럼이 있는 테이블은 가져올 수 없습니다. 컬럼명 비교는 대소문자를 구분하지 않습니다. 문제가 없는 업무나 테이블은 가져올 데이터에서 선택해 진행할 수 있습니다.
          </span>
        </div>
      ) : null}

      {largeImport ? (
        <div className="mt-2 rounded-md border border-[var(--info-border)] bg-[var(--info-bg)] px-2 py-1.5 text-xs text-[var(--info-text)]">
          대용량 가져오기로 처리합니다. 저장 단계는 업무, 테이블, 컬럼, 제약/관계 순서로 나누어 진행됩니다.
        </div>
      ) : null}

      <div className="mt-3 flex gap-2 border-b border-border-subtle">
        <button
          className={`border-b-2 px-1 pb-2 text-xs font-bold ${
            activePreviewTab === "data" ? "border-accent text-accent" : "border-transparent text-text-muted"
          }`}
          onClick={() => setSelectedPreviewTab({ key: previewTabKey, tab: "data" })}
          type="button"
        >
          가져올 데이터
        </button>
        {hasBlockingIssues ? (
          <button
            className={`border-b-2 px-1 pb-2 text-xs font-bold ${
              activePreviewTab === "issues" ? "border-[var(--danger-text)] text-[var(--danger-text)]" : "border-transparent text-text-muted"
            }`}
            onClick={() => setSelectedPreviewTab({ key: previewTabKey, tab: "issues" })}
            type="button"
          >
            검증 문제 {preview.blockingIssueCount}
          </button>
        ) : null}
      </div>

      {activePreviewTab === "issues" && hasBlockingIssues ? (
        <ImportValidationIssueList issues={preview.issues} />
      ) : (
        <>
          {preview.warnings.length > 0 ? (
            <div className="mt-2 rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-1.5 text-xs text-[var(--warning-text)]">
              {preview.warnings.join(" ")}
            </div>
          ) : null}

          <ImportSelectionPanel
            activeDocument={activeDocument}
            importSelection={importSelection}
            preview={preview}
            setActiveDocumentIndex={setActiveDocumentIndex}
            setDocumentTablesSelected={setDocumentTablesSelected}
            toggleImportDocumentSelection={toggleImportDocumentSelection}
            toggleImportTableSelection={toggleImportTableSelection}
          />
        </>
      )}
    </div>
  );
}

function ImportSelectionPanel({
  activeDocument,
  importSelection,
  preview,
  setActiveDocumentIndex,
  setDocumentTablesSelected,
  toggleImportDocumentSelection,
  toggleImportTableSelection,
}: {
  activeDocument: ErdImportPreview["documents"][number] | null;
  importSelection: ImportSelectionState;
  preview: ErdImportPreview;
  setActiveDocumentIndex: (documentIndex: number) => void;
  setDocumentTablesSelected: (document: ErdImportPreview["documents"][number], selected: boolean) => void;
  toggleImportDocumentSelection: (document: ErdImportPreview["documents"][number]) => void;
  toggleImportTableSelection: (documentIndex: number, tableKey: string) => void;
}) {
  return (
    <div className="mt-3 overflow-hidden rounded-md border border-border-subtle">
      <div className="grid min-h-48 grid-cols-[220px_minmax(0,1fr)]">
        <div className="border-r border-border-subtle bg-surface-muted/50">
          <div className="border-b border-border-subtle px-2 py-1.5 text-xs font-bold text-text-secondary">
            업무 {preview.documentCount}개
          </div>
          <div className="max-h-60 overflow-auto">
            {preview.documents.map((document) => {
              const selectedTableKeys = importSelection[document.documentIndex] ?? document.tableItems.map((table) => table.key);
              const status = getImportDocumentSelectionStatus(document, selectedTableKeys);
              const isActive = activeDocument?.documentIndex === document.documentIndex;

              return (
                <div
                  className={`flex items-center justify-between gap-2 border-b border-border-subtle px-2 py-1.5 text-xs last:border-b-0 ${
                    isActive ? "bg-[var(--info-bg)]" : "bg-surface"
                  }`}
                  key={`${document.documentIndex}-${document.folderName}`}
                >
                  <button
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setActiveDocumentIndex(document.documentIndex)}
                    type="button"
                  >
                    <span className="block truncate font-semibold text-text-primary">{document.folderName}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-text-muted">{document.diagramName}</span>
                  </button>
                  <button
                    aria-label={`${document.folderName} 업무 가져오기 상태 변경`}
                    aria-pressed={status !== "제외"}
                    className={`inline-flex h-6 min-w-16 shrink-0 items-center justify-center rounded-full border px-2 text-[11px] font-bold ${
                      status === "전체"
                        ? "border-accent bg-accent text-white"
                        : status === "제외"
                          ? "border-border-subtle bg-surface-muted text-text-muted"
                          : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-text)]"
                    }`}
                    onClick={() => toggleImportDocumentSelection(document)}
                    type="button"
                  >
                    {status}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        <div className="min-w-0 bg-surface">
          {activeDocument ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-border-subtle bg-surface-muted/40 px-2 py-2">
                <span className="truncate text-xs font-bold text-text-primary">{activeDocument.folderName} 업무 테이블</span>
                <div className="flex shrink-0 gap-1">
                  <button className="h-7 rounded-md border border-border-subtle px-2 text-[11px] font-bold text-text-secondary" onClick={() => setDocumentTablesSelected(activeDocument, true)} type="button">
                    전체 포함
                  </button>
                  <button className="h-7 rounded-md border border-border-subtle px-2 text-[11px] font-bold text-text-secondary" onClick={() => setDocumentTablesSelected(activeDocument, false)} type="button">
                    전체 제외
                  </button>
                </div>
              </div>
              <div className="max-h-60 overflow-auto">
                {activeDocument.tableItems.map((table) => {
                  const selectedTableKeys = importSelection[activeDocument.documentIndex] ?? activeDocument.tableItems.map((item) => item.key);
                  const isSelected = selectedTableKeys.includes(table.key);
                  const hasIssue = preview.issues.some((issue) => (
                    issue.documentIndex === activeDocument.documentIndex &&
                    issue.tableKey === table.key
                  ));

                  return (
                    <button
                      aria-label={`${table.name} 테이블 가져오기 ${isSelected ? "제외" : "포함"}`}
                      aria-pressed={isSelected}
                      className={`grid w-full grid-cols-[minmax(0,1fr)_138px_auto] items-center gap-2 border-b border-border-subtle px-2 py-1.5 text-left text-xs last:border-b-0 ${
                        isSelected ? "border-l-2 border-l-accent bg-[var(--info-bg)]" : "bg-surface-muted/60 text-text-muted"
                      }`}
                      key={table.key}
                      onClick={() => toggleImportTableSelection(activeDocument.documentIndex, table.key)}
                      type="button"
                    >
                      <span className="block min-w-0">
                        <span className="block truncate font-mono font-semibold text-text-primary">{table.name}</span>
                        {table.displayName ? (
                          <span className="block truncate text-[11px] text-text-muted">{table.displayName}</span>
                        ) : null}
                      </span>
                      <span className="truncate text-right text-[11px] text-text-muted">
                        컬럼 {table.columnCount} · 제약 {table.constraintCount} · 관계 {table.relationshipCount}
                      </span>
                      <span className="flex shrink-0 items-center justify-end gap-1">
                        {hasIssue ? (
                          <span className="rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--danger-text)]">
                            검증 문제
                          </span>
                        ) : null}
                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${isSelected ? "border-accent bg-accent text-white" : "border-border-subtle bg-surface text-text-muted"}`}>
                          {isSelected ? "선택됨" : "제외"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ImportValidationIssueList({ issues }: { issues: ErdImportPreview["issues"] }) {
  return (
    <div className="mt-3 overflow-auto rounded-md border border-[var(--danger-border)]">
      <div className="grid min-w-[560px] grid-cols-[1fr_1fr_2fr_96px] gap-2 border-b border-[var(--danger-border)] bg-[var(--danger-bg)] px-2 py-1.5 text-xs font-bold text-[var(--danger-text)]">
        <span>테이블</span>
        <span>중복 컬럼</span>
        <span>원본 컬럼 비교</span>
        <span>조치</span>
      </div>
      {issues.map((issue) => (
        <div
          className="grid min-w-[560px] grid-cols-[1fr_1fr_2fr_96px] gap-2 border-b border-border-subtle px-2 py-1.5 text-xs last:border-b-0"
          key={`${issue.folderName}-${issue.diagramName}-${issue.tableName}-${issue.normalizedColumnName}`}
        >
          <span className="min-w-0" title={issue.tableDisplayName ?? issue.tableName}>
            <span className="block truncate font-mono font-semibold text-text-primary">{issue.tableName}</span>
            {issue.tableDisplayName ? (
              <span className="block truncate text-[11px] text-text-muted">{issue.tableDisplayName}</span>
            ) : null}
          </span>
          <span className="min-w-0 truncate font-mono font-semibold text-[var(--danger-text)]">{issue.columnName}</span>
          <span className="min-w-0 text-text-secondary">{formatDuplicateColumnOccurrences(issue.occurrences)}</span>
          <span className="font-semibold text-text-secondary">{issue.action}</span>
        </div>
      ))}
    </div>
  );
}

function ImportProgressPanel({ error, pending }: { error: string; pending: boolean }) {
  if (!pending) {
    return (
      <ImportProgressContent
        activeIndex={0}
        error={error}
        pending={false}
      />
    );
  }

  return <PendingImportProgress error={error} />;
}

function PendingImportProgress({ error }: { error: string }) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((currentIndex) => getNextImportProgressStepIndex(currentIndex, importProgressSteps.length));
    }, importProgressStepIntervalMs);

    return () => window.clearInterval(timer);
  }, []);

  return <ImportProgressContent activeIndex={activeIndex} error={error} pending />;
}

function ImportProgressContent({ activeIndex, error, pending }: { activeIndex: number; error: string; pending: boolean }) {
  const activeStep = importProgressSteps[activeIndex];
  const statusLabel = error ? "가져오기 실패" : pending ? activeStep.label : "가져오기 대기";
  const percent = getImportProgressPercent(pending, activeIndex, importProgressSteps.length);

  return (
    <div
      aria-live="polite"
      className="rounded-lg border border-border-subtle bg-surface-muted/60 px-3 py-3"
      role="status"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-text-primary">{statusLabel}</p>
          <p className="mt-1 text-xs text-text-secondary">
            {error || (pending ? activeStep.description : "파일을 선택한 뒤 가져오기를 누르면 진행 상태가 표시됩니다.")}
          </p>
        </div>
      </div>

      <div aria-hidden className="mt-2 flex items-center justify-center gap-2 text-[11px]">
        {importProgressSteps.map((step, index) => {
          const state = getImportProgressStepState(pending, activeIndex, index);
          const isActive = state === "current";
          const isComplete = state === "complete";
          return (
            <span
              className={`h-1.5 flex-1 rounded-full ${
                isComplete || isActive ? "bg-accent" : "bg-border-subtle/80"
              }`}
              key={step.id}
              title={step.label}
            />
          );
        })}
      </div>

      {pending ? (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs leading-4 text-text-secondary">
          <span>진행 단계 {activeIndex + 1}/{importProgressSteps.length}</span>
          <span>{percent}%</span>
        </div>
      ) : null}
    </div>
  );
}

function ImportSubmitControls({
  blockingIssueCount,
  disabled,
  pending,
}: {
  blockingIssueCount: number;
  disabled: boolean;
  pending: boolean;
}) {
  return (
    <button
      className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400"
      disabled={disabled || pending || blockingIssueCount > 0}
      type="submit"
    >
      {pending ? <LoaderCircle size={14} aria-hidden className="animate-spin" /> : <Upload size={14} aria-hidden />}
      {pending ? "가져오는 중" : blockingIssueCount > 0 ? `검증 문제 ${blockingIssueCount}개` : "파일 가져오기"}
    </button>
  );
}

function formatExchangeLabel(format: ErdImportPreview["format"]) {
  if (format === "cwm-xmi") {
    return "CWM XMI";
  }

  if (format === "erwin-xml") {
    return "ERwin XML";
  }

  if (format === "ddl") {
    return "SQL DDL";
  }

  return "JSON";
}

function formatDuplicateColumnOccurrences(occurrences: ErdImportPreview["issues"][number]["occurrences"]) {
  return occurrences
    .map((occurrence) => {
      const displayName = occurrence.displayName ? ` / ${occurrence.displayName}` : "";
      return `${occurrence.sortOrder}번째 ${occurrence.type}${displayName}`;
    })
    .join(" · ");
}

function createDefaultImportSelection(preview: ErdImportPreview): ImportSelectionState {
  return Object.fromEntries(
    preview.documents.map((document) => [
      document.documentIndex,
      document.tableItems.map((table) => table.key),
    ]),
  );
}

function getImportSelectionPayload(preview: ErdImportPreview | null, selection: ImportSelectionState) {
  const payload = getImportSelectionPayloadObject(preview, selection);

  return payload ? JSON.stringify(payload) : "";
}

function getImportSelectionPayloadObject(preview: ErdImportPreview | null, selection: ImportSelectionState) {
  if (!preview) {
    return null;
  }

  return {
    documents: preview.documents.map((document) => ({
      documentIndex: document.documentIndex,
      tableKeys: selection[document.documentIndex] ?? document.tableItems.map((table) => table.key),
    })),
  };
}

function getImportDocumentSelectionStatus(document: ErdImportPreview["documents"][number], selectedTableKeys: string[]) {
  if (selectedTableKeys.length === 0) {
    return "제외";
  }

  if (selectedTableKeys.length === document.tableItems.length) {
    return "전체";
  }

  return `일부 ${selectedTableKeys.length}/${document.tableItems.length}`;
}

function getImportSelectedTotals(preview: ErdImportPreview, selection: ImportSelectionState) {
  return preview.documents.reduce(
    (totals, document) => {
      const selectedTableKeys = new Set(selection[document.documentIndex] ?? document.tableItems.map((table) => table.key));
      const selectedTables = document.tableItems.filter((table) => selectedTableKeys.has(table.key));

      return {
        columns: totals.columns + selectedTables.reduce((total, table) => total + table.columnCount, 0),
        tables: totals.tables + selectedTables.length,
      };
    },
    {
      columns: 0,
      tables: 0,
    },
  );
}

function waitForImportProgressCompletion(startedAt: number) {
  const elapsedMs = Date.now() - startedAt;
  const remainingMs = Math.max(0, getImportProgressMinimumDurationMs(importProgressSteps.length) - elapsedMs);

  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, remainingMs);
  });
}

function getExportFileName(contentDisposition: string | null, format: string) {
  const fallbackExtension = format === "json" ? "json" : "xml";

  if (!contentDisposition) {
    return `project.${fallbackExtension}`;
  }

  const encodedFileName = contentDisposition.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  if (encodedFileName) {
    return decodeURIComponent(encodedFileName);
  }

  const fileName = contentDisposition.match(/filename="?([^";]+)"?/)?.[1];
  return fileName ?? `project.${fallbackExtension}`;
}
