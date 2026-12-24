"use client";

import { Ban, Check, Copy, KeyRound, Plus, ShieldAlert, Terminal, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast-provider";
import { formatDateTime } from "@/lib/format/date";
import type { McpApiKeyScopeValue, McpApiKeyStatus, McpKeyExpiryOption } from "@/lib/mcp/api-key";
import {
  buildMcpClientConfigSnippet,
  buildMcpEndpointUrl,
  type McpClientSnippetKind,
} from "@/lib/mcp/client-config";
import type { McpApiKeySummary } from "@/server/mcp/api-keys";

type McpKeysManagerProps = {
  initialKeys: McpApiKeySummary[];
  initialOrigin: string;
};

type ConfirmTarget = {
  action: "revoke" | "delete";
  key: McpApiKeySummary;
};

const clientTabs: Array<{ id: McpClientSnippetKind; label: string; description: string }> = [
  {
    id: "claude-code",
    label: "Claude Code",
    description: "`.mcp.json` 또는 Claude Code 원격 MCP 설정에 추가하세요.",
  },
  {
    id: "gemini-cli",
    label: "Gemini CLI",
    description: "`~/.gemini/settings.json`의 `mcpServers` 항목에 추가하세요.",
  },
  {
    id: "claude-desktop",
    label: "Claude Desktop",
    description: "`claude_desktop_config.json`에서 `mcp-remote` 브릿지로 연결하세요.",
  },
];

const expiryOptions: Array<{ value: McpKeyExpiryOption; label: string }> = [
  { value: "30d", label: "30일" },
  { value: "90d", label: "90일 (권장)" },
  { value: "365d", label: "1년" },
  { value: "never", label: "만료 없음" },
];

function statusLabel(status: McpApiKeyStatus) {
  switch (status) {
    case "ACTIVE":
      return { label: "활성", tone: "green" as const };
    case "EXPIRED":
      return { label: "만료됨", tone: "orange" as const };
    case "REVOKED":
      return { label: "폐기됨", tone: "slate" as const };
  }
}

function scopeLabel(scope: McpApiKeyScopeValue) {
  return scope === "READ_WRITE"
    ? { label: "읽기+쓰기", tone: "blue" as const }
    : { label: "읽기 전용", tone: "slate" as const };
}

function formatOptionalDate(isoString: string | null, emptyLabel: string) {
  if (!isoString) {
    return emptyLabel;
  }

  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return emptyLabel;
  }

  return formatDateTime(parsed);
}

function subscribeOrigin() {
  return () => {};
}

export function McpKeysManager({ initialKeys, initialOrigin }: McpKeysManagerProps) {
  const { showToast } = useToast();
  const [keys, setKeys] = useState<McpApiKeySummary[]>(initialKeys);
  const origin = useSyncExternalStore(
    subscribeOrigin,
    () => (typeof window !== "undefined" && window.location.origin ? window.location.origin : initialOrigin),
    () => initialOrigin,
  );
  const [activeClientTab, setActiveClientTab] = useState<McpClientSnippetKind>("claude-code");

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [scope, setScope] = useState<McpApiKeyScopeValue>("READ_WRITE");
  const [expiryOption, setExpiryOption] = useState<McpKeyExpiryOption>("90d");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  // 발급 직후 1회만 노출되는 원문 키 상태
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<{ apiKey: McpApiKeySummary; plainKey: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [isMutatingTarget, setIsMutatingTarget] = useState(false);

  useEffect(() => {
    if (!isCreateModalOpen && !confirmTarget) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      if (confirmTarget && !isMutatingTarget) {
        setConfirmTarget(null);
      } else if (isCreateModalOpen && !isSubmittingCreate) {
        setIsCreateModalOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [confirmTarget, isCreateModalOpen, isMutatingTarget, isSubmittingCreate]);

  const endpointUrl = useMemo(() => buildMcpEndpointUrl(origin), [origin]);
  const activeTabInfo = clientTabs.find((tab) => tab.id === activeClientTab) ?? clientTabs[0];
  const configSnippet = useMemo(
    () => buildMcpClientConfigSnippet(activeClientTab, endpointUrl, newlyCreatedKey?.plainKey),
    [activeClientTab, endpointUrl, newlyCreatedKey?.plainKey],
  );

  const activeKeyCount = useMemo(() => keys.filter((item) => item.status === "ACTIVE").length, [keys]);

  async function copyText(text: string, copyKey: string, successMessage: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(copyKey);
      showToast(successMessage, { variant: "success" });
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === copyKey ? null : prev));
      }, 2000);
    } catch {
      showToast("클립보드에 복사하지 못했습니다. 직접 선택해 복사해 주세요.", { variant: "error" });
    }
  }

  async function handleCreateKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);

    const trimmedName = keyName.trim();
    if (!trimmedName) {
      setCreateError("키 이름을 입력하세요.");
      return;
    }

    setIsSubmittingCreate(true);
    try {
      const response = await fetch("/api/mcp-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          scope,
          expiryOption,
        }),
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.apiKey || !payload?.plainKey) {
        throw new Error(payload?.message ?? "MCP API 키 발급에 실패했습니다.");
      }

      setKeys((prev) => [payload.apiKey as McpApiKeySummary, ...prev]);
      setNewlyCreatedKey({
        apiKey: payload.apiKey as McpApiKeySummary,
        plainKey: payload.plainKey as string,
      });
      setIsCreateModalOpen(false);
      setKeyName("");
      setScope("READ_WRITE");
      setExpiryOption("90d");
      showToast("새 MCP API 키가 발급되었습니다.", { variant: "success" });
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "MCP API 키 발급에 실패했습니다.");
    } finally {
      setIsSubmittingCreate(false);
    }
  }

  async function handleConfirmMutation() {
    if (!confirmTarget) {
      return;
    }

    setIsMutatingTarget(true);
    try {
      const { action, key } = confirmTarget;
      const response = await fetch(`/api/mcp-keys/${encodeURIComponent(key.id)}`, {
        method: action === "revoke" ? "PATCH" : "DELETE",
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          payload?.message ?? (action === "revoke" ? "키 폐기에 실패했습니다." : "키 삭제에 실패했습니다."),
        );
      }

      if (action === "revoke" && payload?.apiKey) {
        setKeys((prev) => prev.map((item) => (item.id === key.id ? (payload.apiKey as McpApiKeySummary) : item)));
        if (newlyCreatedKey?.apiKey.id === key.id) {
          setNewlyCreatedKey(null);
        }
        showToast(`'${key.name}' 키를 폐기했습니다.`, { variant: "info" });
      } else {
        setKeys((prev) => prev.filter((item) => item.id !== key.id));
        if (newlyCreatedKey?.apiKey.id === key.id) {
          setNewlyCreatedKey(null);
        }
        showToast(`'${key.name}' 키를 삭제했습니다.`, { variant: "info" });
      }

      setConfirmTarget(null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "요청 처리에 실패했습니다.", { variant: "error" });
    } finally {
      setIsMutatingTarget(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 상단 제목 및 키 발급 CTA */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-md bg-text-primary text-surface">
            <KeyRound size={20} aria-hidden />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">MCP 키 관리</h1>
            <p className="mt-1 text-sm text-text-secondary">
              Claude, Gemini 같은 LLM 클라이언트에서 내 계정의 웹 ERD 프로젝트를 조회·수정할 수 있는 MCP API 키를 발급하고 관리합니다.
            </p>
          </div>
        </div>
        <button
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          onClick={() => {
            setCreateError(null);
            setIsCreateModalOpen(true);
          }}
          type="button"
        >
          <Plus size={16} aria-hidden />
          새 MCP 키 발급
        </button>
      </div>

      {/* 발급 직후 1회 노출 배너 */}
      {newlyCreatedKey ? (
        <section
          aria-live="polite"
          className="rounded-lg border border-accent bg-accent-muted/40 p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 shrink-0 text-accent" size={18} aria-hidden />
              <div>
                <h2 className="text-sm font-semibold text-text-primary">
                  &apos;{newlyCreatedKey.apiKey.name}&apos; 키가 발급되었습니다
                </h2>
                <p className="mt-1 text-xs text-text-secondary">
                  보안을 위해 키 원문은 지금 한 번만 표시됩니다. 이 영역을 닫으면 다시 확인할 수 없으니 안전한 곳에 복사해 보관하세요.
                </p>
              </div>
            </div>
            <button
              aria-label="발급 키 안내 닫기"
              className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-surface hover:text-text-primary"
              onClick={() => setNewlyCreatedKey(null)}
              type="button"
            >
              <X size={16} aria-hidden />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface px-3 py-2">
            <code className="min-w-0 flex-1 break-all font-mono text-xs font-medium text-text-primary">
              {newlyCreatedKey.plainKey}
            </code>
            <button
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-text-primary hover:bg-surface-muted"
              onClick={() =>
                void copyText(newlyCreatedKey.plainKey, "plain-key", "MCP API 키 원문을 복사했습니다.")
              }
              type="button"
            >
              {copiedId === "plain-key" ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
              {copiedId === "plain-key" ? "복사됨" : "키 복사"}
            </button>
          </div>

          <p className="mt-2 text-xs text-text-muted">
            아래 LLM 연결 설정 스니펫에도 방금 발급된 키가 자동으로 채워져 있습니다.
          </p>
        </section>
      ) : null}

      {/* 발급된 키 목록 표 */}
      <section className="rounded-lg border border-border-subtle bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-text-primary">발급된 MCP API 키</h2>
            <p className="mt-0.5 text-xs text-text-muted">
              활성 키 {activeKeyCount}개 · 계정이 소유자 또는 편집자 권한을 가진 모든 활성 프로젝트에 접근할 수 있습니다.
            </p>
          </div>
        </div>

        {keys.length === 0 ? (
          <div className="flex flex-col items-start justify-between gap-3 px-4 py-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-text-primary">아직 발급된 MCP API 키가 없습니다.</p>
              <p className="mt-1 text-xs text-text-secondary">
                Claude 또는 Gemini에서 웹 ERD를 조회·수정하려면 먼저 새 MCP 키를 발급해 주세요.
              </p>
            </div>
            <button
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
              onClick={() => {
                setCreateError(null);
                setIsCreateModalOpen(true);
              }}
              type="button"
            >
              <Plus size={16} aria-hidden />
              새 MCP 키 발급
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-muted/60 text-xs font-semibold text-text-secondary">
                  <th className="px-4 py-2.5">키 이름</th>
                  <th className="px-4 py-2.5">키 식별자</th>
                  <th className="px-4 py-2.5">권한</th>
                  <th className="px-4 py-2.5">상태</th>
                  <th className="px-4 py-2.5">마지막 사용</th>
                  <th className="px-4 py-2.5">만료일</th>
                  <th className="px-4 py-2.5">생성일</th>
                  <th className="px-4 py-2.5 text-right">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {keys.map((item) => {
                  const statusBadge = statusLabel(item.status);
                  const scopeBadge = scopeLabel(item.scope);
                  const isActive = item.status === "ACTIVE";

                  return (
                    <tr className="h-12 transition hover:bg-surface-muted/60" key={item.id}>
                      <td className="px-4 py-2.5 font-medium text-text-primary">{item.name}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-text-secondary">{item.keyPrefix}</td>
                      <td className="px-4 py-2.5">
                        <Badge tone={scopeBadge.tone}>{scopeBadge.label}</Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-text-secondary">
                        {formatOptionalDate(item.lastUsedAt, "사용 이력 없음")}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-text-secondary">
                        {formatOptionalDate(item.expiresAt, "만료 없음")}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-text-secondary">
                        {formatOptionalDate(item.createdAt, "-")}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isActive ? (
                            <button
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                              onClick={() => setConfirmTarget({ action: "revoke", key: item })}
                              type="button"
                            >
                              <Ban size={13} aria-hidden />
                              폐기
                            </button>
                          ) : null}
                          <button
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium text-danger hover:bg-surface-muted"
                            onClick={() => setConfirmTarget({ action: "delete", key: item })}
                            type="button"
                          >
                            <Trash2 size={13} aria-hidden />
                            삭제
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
      </section>

      {/* MCP 연결 안내 및 Claude/Gemini 설정 스니펫 */}
      <section className="rounded-lg border border-border-subtle bg-surface p-4">
        <div className="flex items-start gap-2.5">
          <Terminal className="mt-0.5 shrink-0 text-text-secondary" size={18} aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-text-primary">LLM 클라이언트 연결 방법</h2>
            <p className="mt-1 text-xs text-text-secondary">
              Streamable HTTP 엔드포인트에 <code className="font-mono">Authorization: Bearer &lt;API_KEY&gt;</code> 헤더를 전달해 연결합니다. 유효한 키가 없으면 연결이 차단됩니다.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-xs font-semibold text-text-secondary" htmlFor="mcp-endpoint-url">
            MCP 서버 엔드포인트 URL
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              className="h-9 min-w-0 flex-1 rounded-md border border-border bg-surface-muted px-3 font-mono text-xs text-text-primary"
              id="mcp-endpoint-url"
              readOnly
              type="text"
              value={endpointUrl}
            />
            <button
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-text-primary hover:bg-surface-muted"
              onClick={() => void copyText(endpointUrl, "endpoint-url", "MCP 서버 URL을 복사했습니다.")}
              type="button"
            >
              {copiedId === "endpoint-url" ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
              {copiedId === "endpoint-url" ? "복사됨" : "URL 복사"}
            </button>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-md border border-border-subtle bg-surface-muted p-0.5" role="tablist">
              {clientTabs.map((tab) => {
                const isSelected = tab.id === activeClientTab;
                return (
                  <button
                    aria-selected={isSelected}
                    className={`rounded px-3 py-1.5 text-xs font-medium transition ${
                      isSelected
                        ? "bg-surface text-text-primary shadow-sm"
                        : "text-text-secondary hover:text-text-primary"
                    }`}
                    key={tab.id}
                    onClick={() => setActiveClientTab(tab.id)}
                    role="tab"
                    type="button"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-text-primary hover:bg-surface-muted"
              onClick={() =>
                void copyText(configSnippet, `snippet-${activeClientTab}`, `${activeTabInfo.label} 연결 설정을 복사했습니다.`)
              }
              type="button"
            >
              {copiedId === `snippet-${activeClientTab}` ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
              {copiedId === `snippet-${activeClientTab}` ? "복사됨" : "설정 JSON 복사"}
            </button>
          </div>

          <p className="mt-2 text-xs text-text-muted">{activeTabInfo.description}</p>
          <pre className="mt-2 overflow-x-auto rounded-md border border-border-subtle bg-surface-muted p-3 font-mono text-xs leading-5 text-text-primary">
            <code>{configSnippet}</code>
          </pre>
        </div>

        <div className="mt-4 rounded-md border border-border-subtle bg-surface-muted/60 px-3 py-2.5 text-xs text-text-secondary">
          <p className="font-semibold text-text-primary">안전 운영 정책</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>읽기 전용 키는 프로젝트·ERD 조회 및 검색만 가능하며, 수정 도구는 차단됩니다.</li>
            <li>프로젝트 삭제 및 업무 폴더 전체 삭제는 MCP 도구에서 제공하지 않습니다.</li>
            <li>다른 사용자가 웹 편집기에서 해당 업무 폴더를 편집 중인 경우 MCP 쓰기 요청이 자동으로 차단됩니다.</li>
            <li>MCP를 통해 반영된 모든 변경 내역은 프로젝트 변경 이력에 <code className="font-mono">[MCP]</code> 표시와 함께 기록됩니다.</li>
          </ul>
        </div>
      </section>

      {/* 새 MCP 키 발급 모달 */}
      {isCreateModalOpen ? (
        <div
          aria-labelledby="create-mcp-key-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          role="dialog"
        >
          <div className="w-full max-w-md rounded-lg border border-border-subtle bg-surface p-5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-text-primary" id="create-mcp-key-title">
                  새 MCP API 키 발급
                </h2>
                <p className="mt-1 text-xs text-text-secondary">
                  용도별로 키를 나누어 발급하면 필요할 때 개별적으로 폐기할 수 있습니다.
                </p>
              </div>
              <button
                aria-label="모달 닫기"
                className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                disabled={isSubmittingCreate}
                onClick={() => setIsCreateModalOpen(false)}
                type="button"
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            <form className="mt-4 space-y-4" onSubmit={(event) => void handleCreateKey(event)}>
              {createError ? (
                <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-medium text-danger" role="alert">
                  {createError}
                </p>
              ) : null}

              <div>
                <label className="block text-xs font-semibold text-text-primary" htmlFor="mcp-key-name">
                  키 이름
                </label>
                <input
                  autoFocus
                  className="mt-1.5 h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none"
                  id="mcp-key-name"
                  maxLength={60}
                  onChange={(event) => setKeyName(event.target.value)}
                  placeholder="예: Claude Code 작업용, Gemini CLI"
                  required
                  type="text"
                  value={keyName}
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-text-primary">권한 범위</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <label
                    className={`cursor-pointer rounded-md border p-2.5 text-xs transition ${
                      scope === "READ_WRITE"
                        ? "border-accent bg-accent-muted/40 text-text-primary"
                        : "border-border-subtle bg-surface text-text-secondary hover:border-border"
                    }`}
                  >
                    <input
                      checked={scope === "READ_WRITE"}
                      className="sr-only"
                      name="mcp-key-scope"
                      onChange={() => setScope("READ_WRITE")}
                      type="radio"
                      value="READ_WRITE"
                    />
                    <span className="block font-semibold text-text-primary">읽기+쓰기</span>
                    <span className="mt-0.5 block text-[11px] text-text-muted">ERD 조회 및 테이블·컬럼·관계 편집</span>
                  </label>

                  <label
                    className={`cursor-pointer rounded-md border p-2.5 text-xs transition ${
                      scope === "READ_ONLY"
                        ? "border-accent bg-accent-muted/40 text-text-primary"
                        : "border-border-subtle bg-surface text-text-secondary hover:border-border"
                    }`}
                  >
                    <input
                      checked={scope === "READ_ONLY"}
                      className="sr-only"
                      name="mcp-key-scope"
                      onChange={() => setScope("READ_ONLY")}
                      type="radio"
                      value="READ_ONLY"
                    />
                    <span className="block font-semibold text-text-primary">읽기 전용</span>
                    <span className="mt-0.5 block text-[11px] text-text-muted">프로젝트·스키마 조회 및 검색만 허용</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-primary" htmlFor="mcp-key-expiry">
                  만료 기간
                </label>
                <select
                  className="mt-1.5 h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none"
                  id="mcp-key-expiry"
                  onChange={(event) => setExpiryOption(event.target.value as McpKeyExpiryOption)}
                  value={expiryOption}
                >
                  {expiryOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  className="inline-flex h-9 items-center rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text-primary hover:bg-surface-muted"
                  disabled={isSubmittingCreate}
                  onClick={() => setIsCreateModalOpen(false)}
                  type="button"
                >
                  취소
                </button>
                <button
                  className="inline-flex h-9 items-center rounded-md bg-accent px-4 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  disabled={isSubmittingCreate}
                  type="submit"
                >
                  {isSubmittingCreate ? "발급 중..." : "키 발급"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* 폐기/삭제 확인 모달 */}
      {confirmTarget ? (
        <div
          aria-labelledby="confirm-mcp-key-action-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          role="dialog"
        >
          <div className="w-full max-w-sm rounded-lg border border-border-subtle bg-surface p-5 shadow-lg">
            <h2 className="text-base font-semibold text-text-primary" id="confirm-mcp-key-action-title">
              {confirmTarget.action === "revoke" ? "MCP 키 폐기 확인" : "MCP 키 삭제 확인"}
            </h2>
            <p className="mt-2 text-sm text-text-secondary">
              <strong className="font-semibold text-text-primary">&apos;{confirmTarget.key.name}&apos;</strong> (
              <code className="font-mono text-xs">{confirmTarget.key.keyPrefix}</code>) 키를{" "}
              {confirmTarget.action === "revoke"
                ? "폐기하시겠습니까? 이 키를 사용하는 모든 LLM 클라이언트의 연결이 즉시 차단됩니다."
                : "영구 삭제하시겠습니까? 이 작업은 되돌릴 수 없으며 연결된 LLM 클라이언트는 더 이상 접근할 수 없습니다."}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                className="inline-flex h-9 items-center rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text-primary hover:bg-surface-muted"
                disabled={isMutatingTarget}
                onClick={() => setConfirmTarget(null)}
                type="button"
              >
                취소
              </button>
              <button
                className="inline-flex h-9 items-center rounded-md bg-danger px-4 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                disabled={isMutatingTarget}
                onClick={() => void handleConfirmMutation()}
                type="button"
              >
                {isMutatingTarget
                  ? "처리 중..."
                  : confirmTarget.action === "revoke"
                    ? "폐기하기"
                    : "삭제하기"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
