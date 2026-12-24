"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";

export type PresenceEditingTargetType = "COLUMN" | "RELATIONSHIP" | "TABLE" | null;

export type ProjectPresenceParticipant = {
  displayName: string;
  editLockExpiresAt: string | null;
  editLockToken: string | null;
  editingTargetId: string | null;
  editingTargetLabel: string | null;
  editingTargetType: string | null;
  folderId: string | null;
  image: string | null;
  isCurrentViewer?: boolean;
  lastSeenAt: string;
  route: string;
  viewLabel: string;
};

export type ProjectPresenceSnapshot = {
  currentFolder: ProjectPresenceParticipant[];
  folderEditLock: ProjectPresenceParticipant | null;
  folderEditLocks: ProjectPresenceParticipant[];
  participants: ProjectPresenceParticipant[];
};

export type PresenceHeartbeatState = {
  diagramId?: string | null;
  editingTargetId?: string | null;
  editingTargetLabel?: string | null;
  editingTargetType?: PresenceEditingTargetType;
  folderId?: string | null;
  route?: string;
  viewLabel?: string;
};

const heartbeatIntervalMs = 60_000;
const presencePollIntervalMs = 60_000;

export function useProjectPresenceHeartbeat({
  apiPath,
  enabled,
  heartbeat,
  onEditLockTokenChange,
}: {
  apiPath?: string;
  enabled: boolean;
  heartbeat: PresenceHeartbeatState;
  onEditLockTokenChange?: (editLock: { expiresAt: string | null; token: string | null }) => void;
}) {
  const latestHeartbeatRef = useRef(heartbeat);

  useEffect(() => {
    latestHeartbeatRef.current = heartbeat;
  }, [heartbeat]);

  const sendHeartbeat = useCallback(async () => {
    if (!enabled || !apiPath) {
      return;
    }

    const response = await fetch(apiPath, {
      body: JSON.stringify(latestHeartbeatRef.current),
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    }).catch(() => undefined);

    if (!response?.ok) {
      return;
    }

    const payload = await response.json().catch(() => null);
    onEditLockTokenChange?.({
      expiresAt: typeof payload?.editLockExpiresAt === "string" ? payload.editLockExpiresAt : null,
      token: typeof payload?.editLockToken === "string" ? payload.editLockToken : null,
    });
  }, [apiPath, enabled, onEditLockTokenChange]);

  const sendPresenceLeave = useCallback(() => {
    if (!enabled || !apiPath) {
      return;
    }

    const leaveUrl = `${apiPath}${apiPath.includes("?") ? "&" : "?"}leave=1`;

    if (navigator.sendBeacon) {
      const payload = new Blob(["{}"], { type: "application/json" });
      const queued = navigator.sendBeacon(leaveUrl, payload);

      if (queued) {
        return;
      }
    }

    void fetch(apiPath, {
      cache: "no-store",
      keepalive: true,
      method: "DELETE",
    }).catch(() => undefined);
  }, [apiPath, enabled]);

  useEffect(() => {
    if (!enabled || !apiPath) {
      return;
    }

    void sendHeartbeat();
    const intervalId = window.setInterval(() => void sendHeartbeat(), heartbeatIntervalMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [apiPath, enabled, sendHeartbeat]);

  useEffect(() => {
    if (!enabled || !apiPath) {
      return;
    }

    function leaveOnPageHide() {
      sendPresenceLeave();
    }

    window.addEventListener("pagehide", leaveOnPageHide);
    window.addEventListener("beforeunload", leaveOnPageHide);

    return () => {
      window.removeEventListener("pagehide", leaveOnPageHide);
      window.removeEventListener("beforeunload", leaveOnPageHide);
      sendPresenceLeave();
    };
  }, [apiPath, enabled, sendPresenceLeave]);

  useEffect(() => {
    return () => {
      sendPresenceLeave();
    };
  }, [sendPresenceLeave]);

  return sendHeartbeat;
}

export function useProjectPresenceSnapshot({
  apiPath,
  enabled,
  folderId,
}: {
  apiPath?: string;
  enabled: boolean;
  folderId?: string | null;
}) {
  const [snapshot, setSnapshot] = useState<ProjectPresenceSnapshot>({
    currentFolder: [],
    folderEditLock: null,
    folderEditLocks: [],
    participants: [],
  });

  const loadPresence = useCallback(async () => {
    if (!enabled || !apiPath) {
      return;
    }

    const requestUrl = folderId
      ? `${apiPath}?folderId=${encodeURIComponent(folderId)}`
      : apiPath;
    const response = await fetch(requestUrl, { cache: "no-store" }).catch(() => null);

    if (!response?.ok) {
      return;
    }

    const payload = await response.json().catch(() => null);
    setSnapshot({
      currentFolder: Array.isArray(payload?.currentFolder) ? payload.currentFolder : [],
      folderEditLock: payload?.folderEditLock && typeof payload.folderEditLock === "object" ? payload.folderEditLock : null,
      folderEditLocks: Array.isArray(payload?.folderEditLocks) ? payload.folderEditLocks : [],
      participants: Array.isArray(payload?.participants) ? payload.participants : [],
    });
  }, [apiPath, enabled, folderId]);

  useEffect(() => {
    if (!enabled || !apiPath) {
      return;
    }

    const initialTimeoutId = window.setTimeout(() => void loadPresence(), 0);
    const intervalId = window.setInterval(() => void loadPresence(), presencePollIntervalMs);

    return () => {
      window.clearTimeout(initialTimeoutId);
      window.clearInterval(intervalId);
    };
  }, [apiPath, enabled, loadPresence]);

  return {
    refresh: loadPresence,
    snapshot,
  };
}

export function ProjectPresenceSummary({
  apiPath,
  projectId,
}: {
  apiPath?: string;
  projectId: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { snapshot } = useProjectPresenceSnapshot({
    apiPath,
    enabled: Boolean(apiPath && projectId),
  });
  const participants = snapshot.participants;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function closeOnOutsideClick(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
    };
  }, [isOpen]);

  if (participants.length === 0) {
    return null;
  }

  const visibleParticipants = participants.slice(0, 3);
  const remainingCount = Math.max(participants.length - visibleParticipants.length, 0);

  return (
    <div className="relative hidden sm:block" ref={containerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label="현재 프로젝트 접속자"
        className="group inline-flex items-center rounded-full bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
        title="현재 프로젝트 접속자"
        type="button"
        onBlur={() => undefined}
        onClick={() => setIsOpen((current) => !current)}
      >
        <span className="flex -space-x-2">
          {visibleParticipants.map((participant) => (
            <UserAvatar
              className="rounded-full ring-2 ring-surface transition group-hover:ring-border-subtle"
              image={participant.image}
              key={`${participant.displayName}:${participant.lastSeenAt}`}
              name={participant.displayName}
              size="xs"
            />
          ))}
          {remainingCount > 0 ? (
            <span className="inline-flex size-6 items-center justify-center rounded-full border border-border-subtle bg-surface-muted text-[11px] font-bold text-text-secondary ring-2 ring-surface transition group-hover:ring-border-subtle">
              +{remainingCount}
            </span>
          ) : null}
        </span>
      </button>
      {isOpen ? <PresencePopover participants={participants} title="현재 프로젝트 접속자" /> : null}
    </div>
  );
}

export function CurrentFolderPresencePanel({
  folderEditLock,
  onReleaseFolderEditLock,
  participants,
}: {
  folderEditLock?: ProjectPresenceParticipant | null;
  onReleaseFolderEditLock?: () => void;
  participants: ProjectPresenceParticipant[];
}) {
  const editingParticipants = useMemo(
    () => participants.filter((participant) => participant.editingTargetType && participant.editingTargetLabel),
    [participants],
  );

  if (participants.length === 0 && editingParticipants.length === 0 && !folderEditLock) {
    return null;
  }

  const visibleParticipants = participants.slice(0, 3);
  const remainingCount = Math.max(participants.length - visibleParticipants.length, 0);
  const visibleEditing = editingParticipants.slice(0, 2);
  const remainingEditingCount = Math.max(editingParticipants.length - visibleEditing.length, 0);
  const hasActiveUsage = visibleEditing.length > 0 || Boolean(folderEditLock);

  return (
    <div className="absolute right-2 top-2 z-20">
      <div
        aria-label="현재 업무 접속자와 편집 중 상태"
        className="max-w-[240px] rounded-md border border-border-subtle bg-surface/95 px-2 py-1.5 text-left text-xs shadow-sm backdrop-blur"
        role="status"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex shrink-0 -space-x-2">
            {visibleParticipants.map((participant) => (
              <UserAvatar
                className="ring-2 ring-surface"
                image={participant.image}
                key={`${participant.displayName}:${participant.lastSeenAt}`}
                name={participant.displayName}
                size="xs"
              />
            ))}
            {remainingCount > 0 ? (
              <span className="inline-flex size-6 items-center justify-center rounded-full border border-border-subtle bg-surface-muted text-[11px] font-bold text-text-secondary ring-2 ring-surface">
                +{remainingCount}
              </span>
            ) : null}
          </span>
          {hasActiveUsage ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-text-secondary">
              <span className="size-1.5 shrink-0 rounded-full bg-success" aria-hidden />
              <span className="min-w-0 truncate font-semibold text-success">사용 중</span>
              {remainingEditingCount > 0 ? <span className="shrink-0 text-text-muted">+{remainingEditingCount}</span> : null}
            </span>
          ) : null}
          {folderEditLock?.isCurrentViewer && onReleaseFolderEditLock ? (
            <CurrentFolderEditLockNotice
              onReleaseFolderEditLock={onReleaseFolderEditLock}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function CurrentFolderEditLockNotice({
  onReleaseFolderEditLock,
}: {
  onReleaseFolderEditLock: () => void;
}) {
  const lockActionLabel = "내 업무 편집 모드를 종료합니다.";
  const lockTitle = "편집중";

  return (
    <button
      aria-label={lockActionLabel}
      className="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
      title={lockTitle}
      type="button"
      onClick={onReleaseFolderEditLock}
    >
      <LockKeyhole size={13} aria-hidden />
    </button>
  );
}

function PresencePopover({
  participants,
  title,
}: {
  participants: ProjectPresenceParticipant[];
  title: string;
}) {
  return (
    <div className="absolute right-0 top-10 z-40 w-72 rounded-md border border-border-subtle bg-surface p-2 text-sm shadow-sm">
      <p className="px-2 py-1 text-xs font-semibold text-text-muted">{title}</p>
      <div className="mt-1 max-h-72 overflow-y-auto">
        {participants.map((participant) => (
          <div className="flex min-w-0 items-center gap-2 rounded-md px-2 py-2" key={`${participant.displayName}:${participant.lastSeenAt}`}>
            <UserAvatar image={participant.image} name={participant.displayName} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-text-primary">{participant.displayName}</p>
              <p className="truncate text-xs text-text-muted">
                {participant.editingTargetLabel
                  ? `${participant.editingTargetLabel} 편집 중`
                  : participant.viewLabel}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
