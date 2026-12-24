"use client";

import type { FormEvent } from "react";
import { Save, Settings2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useToast } from "@/components/ui/toast-provider";
import { updateConstraintNamingRulesAction } from "@/server/actions/platform";
import {
  buildConstraintPolicyRows,
  buildConstraintPolicyPreviewFromFormat,
  constraintPolicyReservedTokens,
  parseConstraintPolicyFormat,
} from "@/features/projects/constraint-naming-policy.mjs";

export type ConstraintPolicyRule = {
  type: "PRIMARY_KEY" | "UNIQUE" | "INDEX";
  prefix: string;
  separator: string;
  format?: string | null;
};

type ProjectConstraintPolicyCardProps = {
  projectId: string;
  rules: ConstraintPolicyRule[];
};

export function ProjectConstraintPolicyCard({ projectId, rules }: ProjectConstraintPolicyCardProps) {
  const { showToast } = useToast();
  const [isLayerOpen, setIsLayerOpen] = useState(false);
  const [savedRules, setSavedRules] = useState<ConstraintPolicyRule[]>(rules);
  const [isSaving, setIsSaving] = useState(false);
  const rows = useMemo(() => buildConstraintPolicyRows(savedRules), [savedRules]);
  const primaryKeyRule = rows.find((row) => row.type === "PRIMARY_KEY") ?? rows[0];
  const uniqueRule = rows.find((row) => row.type === "UNIQUE") ?? rows[1];
  const indexRule = rows.find((row) => row.type === "INDEX") ?? rows[2];
  const [pkPrefix, setPkPrefix] = useState(primaryKeyRule?.prefix ?? "PK");
  const [ukPrefix, setUkPrefix] = useState(uniqueRule?.prefix ?? "UK");
  const [indexPrefix, setIndexPrefix] = useState(indexRule?.prefix ?? "IX");
  const [separator, setSeparator] = useState(primaryKeyRule?.separator ?? "_");
  const [pkFormat, setPkFormat] = useState(primaryKeyRule?.format ?? "PK_${TABLE}");
  const [ukFormat, setUkFormat] = useState(uniqueRule?.format ?? "UK_${TABLE}");
  const [indexFormat, setIndexFormat] = useState(indexRule?.format ?? "IX_${TABLE}_${N:02d}");
  const draftRows = useMemo(
    () =>
      buildConstraintPolicyRows([
        { type: "PRIMARY_KEY", prefix: pkPrefix, separator },
        { type: "UNIQUE", prefix: ukPrefix, separator },
        { type: "INDEX", prefix: indexPrefix, separator },
      ]),
    [indexPrefix, pkPrefix, separator, ukPrefix],
  );

  const openLayer = () => {
    setPkPrefix(primaryKeyRule?.prefix ?? "PK");
    setUkPrefix(uniqueRule?.prefix ?? "UK");
    setIndexPrefix(indexRule?.prefix ?? "IX");
    setSeparator(primaryKeyRule?.separator ?? "_");
    setPkFormat(primaryKeyRule?.format ?? "PK_${TABLE}");
    setUkFormat(uniqueRule?.format ?? "UK_${TABLE}");
    setIndexFormat(indexRule?.format ?? "IX_${TABLE}_${N:02d}");
    setIsLayerOpen(true);
  };
  const updateFormat = (type: ConstraintPolicyRule["type"], value: string) => {
    const parsed = parseConstraintPolicyFormat(value, type);

    setSeparator(parsed.separator);

    if (type === "PRIMARY_KEY") {
      setPkFormat(value);
      setPkPrefix(parsed.prefix);
      return;
    }

    if (type === "UNIQUE") {
      setUkFormat(value);
      setUkPrefix(parsed.prefix);
      return;
    }

    setIndexFormat(value);
    setIndexPrefix(parsed.prefix);
  };
  const handlePolicySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    setIsSaving(true);

    try {
      const result = await updateConstraintNamingRulesAction(new FormData(event.currentTarget));

      if (!result.ok || !result.rules) {
        showToast(result.message, { variant: "error" });
        return;
      }

      setSavedRules(result.rules);
      setIsLayerOpen(false);
      showToast(result.message, { variant: "success" });
    } catch {
      showToast("제약조건 기본 설정을 저장하지 못했습니다.", { variant: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <section className="border-t border-border-subtle pt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold">제약조건 기본 설정</h2>
            <p className="mt-1 text-xs leading-5 text-text-secondary">
              PK/UK/INDEX 생성 시 적용되는 기본 네이밍 정책입니다.
            </p>
          </div>
          <button
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-3 text-sm font-semibold text-text-secondary hover:bg-surface-muted"
            type="button"
            onClick={openLayer}
          >
            <Settings2 size={15} aria-hidden />
            정책 수정
          </button>
        </div>

        <div className="mt-4 grid gap-2">
          {rows.map((row) => (
            <div
              className="grid gap-2 rounded-md border border-border-subtle bg-surface px-3 py-2 sm:grid-cols-[70px_minmax(0,1fr)_minmax(120px,auto)] sm:items-center"
              key={row.type}
            >
              <span className="text-xs font-semibold text-text-secondary">{row.label}</span>
              <code className="truncate font-mono text-xs font-semibold text-text-primary">{row.format}</code>
              <span className="text-xs text-text-muted sm:text-right">{row.preview}</span>
            </div>
          ))}
        </div>
      </section>

      {isLayerOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35" role="presentation">
          <div
            aria-modal="true"
            className="flex h-full w-full max-w-lg flex-col border-l border-border-subtle bg-surface shadow-xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold">제약조건 기본 설정</h2>
                <p className="mt-1 text-sm leading-5 text-text-secondary">
                  접두어와 구분자를 수정하면 이후 자동 생성되는 제약조건 이름에 적용됩니다.
                </p>
              </div>
              <button
                aria-label="정책 수정 닫기"
                className="mt-0.5 rounded-md p-1 text-text-muted hover:bg-surface-muted"
                type="button"
                onClick={() => setIsLayerOpen(false)}
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            <form className="flex min-h-0 flex-1 flex-col" onSubmit={handlePolicySubmit}>
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
                <input name="projectId" type="hidden" value={projectId} />
                <input name="returnTo" type="hidden" value={`/projects/${projectId}/edit`} />

                <div className="grid gap-4">
                  <input name="pkPrefix" type="hidden" value={pkPrefix} />
                  <input name="ukPrefix" type="hidden" value={ukPrefix} />
                  <input name="indexPrefix" type="hidden" value={indexPrefix} />
                  <input name="separator" type="hidden" value={separator} />
                  <input name="pkFormat" type="hidden" value={pkFormat} />
                  <input name="ukFormat" type="hidden" value={ukFormat} />
                  <input name="indexFormat" type="hidden" value={indexFormat} />

                  <PolicyFormatField
                    exampleDescription={draftRows[0]?.exampleDescription ?? ""}
                    label="PK 포맷"
                    preview={buildConstraintPolicyPreviewFromFormat(pkFormat)}
                    value={pkFormat}
                    onChange={(value) => updateFormat("PRIMARY_KEY", value)}
                  />
                  <PolicyFormatField
                    exampleDescription={draftRows[1]?.exampleDescription ?? ""}
                    label="UK 포맷"
                    preview={buildConstraintPolicyPreviewFromFormat(ukFormat)}
                    value={ukFormat}
                    onChange={(value) => updateFormat("UNIQUE", value)}
                  />
                  <PolicyFormatField
                    exampleDescription={draftRows[2]?.exampleDescription ?? ""}
                    label="INDEX 포맷"
                    preview={buildConstraintPolicyPreviewFromFormat(indexFormat)}
                    value={indexFormat}
                    onChange={(value) => updateFormat("INDEX", value)}
                  />
                </div>

                <div className="rounded-md border border-border-subtle bg-surface px-3 py-3">
                  <p className="text-sm font-semibold">사용 가능한 예약어</p>
                  <div className="mt-3 grid gap-2">
                    {constraintPolicyReservedTokens.map((token) => (
                      <div
                        className="grid gap-1 rounded-md bg-surface-muted/60 px-2 py-2 sm:grid-cols-[120px_minmax(0,1fr)] sm:items-center"
                        key={token.value}
                      >
                        <code className="font-mono text-xs font-semibold text-text-primary">{token.value}</code>
                        <span className="text-xs text-text-secondary">{token.description}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-xs leading-5 text-text-muted">
                    예약어는 대문자로 입력합니다. INDEX 포맷에는{" "}
                    <code className="font-mono text-[11px] text-text-secondary">{"${N:02d}"}</code>를 사용할 수
                    있습니다.
                  </p>
                </div>

              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-5 py-4">
                <PolicySaveButton isSaving={isSaving} />
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}

function PolicyFormatField({
  exampleDescription,
  label,
  onChange,
  preview,
  value,
}: {
  exampleDescription: string;
  label: string;
  onChange: (value: string) => void;
  preview: string;
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <input
        className="mt-2 h-10 w-full rounded-md border border-border-subtle bg-surface px-3 font-mono text-sm outline-none focus:border-accent"
        maxLength={80}
        required
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      <span className="mt-1 block text-xs text-text-muted">
        현재 예시: <code className="font-mono font-semibold text-text-primary">{preview}</code>
      </span>
      <span className="mt-1 block text-xs leading-5 text-text-muted">{exampleDescription}</span>
    </label>
  );
}

function PolicySaveButton({ isSaving }: { isSaving: boolean }) {
  return (
    <button
      className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400"
      disabled={isSaving}
      type="submit"
    >
      <Save size={14} aria-hidden />
      {isSaving ? "저장 중" : "저장"}
    </button>
  );
}
