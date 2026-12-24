"use client";

import { ChevronDown, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { UserAvatar } from "@/components/ui/avatar";
import { ProjectMemberChip } from "./project-member-chip";

type SelectableMember = {
  image?: string | null;
  id: string;
  name: string;
  email: string;
};

type AddedMember = {
  image?: string | null;
  id: string;
  name: string;
  email: string;
};

type NewProjectMemberSetupMode = "local" | "manual-submit";
type NewProjectMemberSetupVariant = "full" | "compact";

type InitialMembersProps = {
  image?: string | null;
  id: string;
  name: string | null;
  email: string | null;
};

function normalizeMember(member: InitialMembersProps | undefined): AddedMember | null {
  if (!member) {
    return null;
  }

  return {
    id: member.id,
    image: member.image,
    name: member.name || member.email || "이름 없음",
    email: member.email || "",
  };
}

export function NewProjectMemberSetupField({
  members,
  mode = "local",
  variant = "full",
  initialEditorMembers = [],
  isSubmitting = false,
  onSubmitMembers,
}: {
  members: SelectableMember[];
  mode?: NewProjectMemberSetupMode;
  variant?: NewProjectMemberSetupVariant;
  initialEditorMembers?: InitialMembersProps[];
  isSubmitting?: boolean;
  onSubmitMembers?: (userIds: string[]) => Promise<void> | void;
}) {
  const MAX_VISIBLE_MEMBERS = 20;
  const [open, setOpen] = useState(false);
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [editorMembers, setEditorMembers] = useState<AddedMember[]>(() =>
    initialEditorMembers
      .map((member) => normalizeMember(member))
      .filter((member): member is AddedMember => Boolean(member)),
  );
  const [showAllEditors, setShowAllEditors] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const memberById = useMemo(() => {
    const map = new Map<string, SelectableMember>();

    members.forEach((member) => {
      map.set(member.id, member);
    });

    return map;
  }, [members]);

  const selectedLabel = useMemo(() => {
    if (selectedMemberIds.length === 0) {
      return "선택된 멤버 없음";
    }

    return `${selectedMemberIds.length}명 선택됨`;
  }, [selectedMemberIds.length]);

  const filteredMembers = useMemo(() => {
    const normalizedSearchQuery = memberSearchQuery.trim().toLowerCase();

    if (!normalizedSearchQuery) {
      return [...members].sort(compareSelectableMembers);
    }

    return members
      .filter(
        (member) =>
          member.name.toLowerCase().includes(normalizedSearchQuery) ||
          member.email.toLowerCase().includes(normalizedSearchQuery),
      )
      .sort(compareSelectableMembers);
  }, [memberSearchQuery, members]);
  const sortedEditorMembers = useMemo(() => [...editorMembers].sort(compareAddedMembers), [editorMembers]);

  function toggleMember(memberId: string) {
    setSelectedMemberIds((currentIds) =>
      currentIds.includes(memberId) ? currentIds.filter((id) => id !== memberId) : [...currentIds, memberId],
    );
  }

  function addMembers() {
    if (selectedMemberIds.length === 0) {
      return;
    }

    const nextEditor = editorMembers.filter((member) => !selectedMemberIds.includes(member.id));
    const added: AddedMember[] = [];

    selectedMemberIds.forEach((memberId) => {
      const member = memberById.get(memberId);

      if (!member) {
        return;
      }

      added.push({
        id: member.id,
        image: member.image,
        name: member.name,
        email: member.email,
      });
    });

    setEditorMembers([...nextEditor, ...added]);

    setMemberSearchQuery("");
    setSelectedMemberIds([]);
    setOpen(false);
  }

  async function submitMembers() {
    if (selectedMemberIds.length === 0 || isSubmitting) {
      return;
    }

    if (onSubmitMembers) {
      try {
        await onSubmitMembers(selectedMemberIds);
      } catch {
        return;
      }

      setMemberSearchQuery("");
      setSelectedMemberIds([]);
      setOpen(false);
      return;
    }

    addMembers();
  }

  function removeMember(memberId: string) {
    setEditorMembers((currentMembers) => currentMembers.filter((member) => member.id !== memberId));
  }

  function clearEditorMembers() {
    setEditorMembers([]);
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

  const isFull = variant === "full";
  const fieldGridClass = "grid grid-cols-1 gap-3 items-start min-w-0 sm:grid-cols-[minmax(0,1fr)_3rem]";
  const addButtonLabelClass = "sr-only";
  const shouldSubmitForm = mode === "manual-submit" && !onSubmitMembers;

  return (
    <div>
      {isFull ? (
        <>
          <span className="text-sm font-semibold">멤버 설정</span>
          <p className="mt-2 text-xs leading-5 text-text-secondary">
            이미 가입된 회원만 추가할 수 있습니다. 선택한 회원은 현재 멤버로 추가됩니다.
          </p>
        </>
      ) : null}

      <div className={isFull ? "mt-3 rounded-md border border-border-subtle bg-surface-muted/30 p-3" : ""} ref={containerRef}>
        <div className="space-y-5">
          <div className={fieldGridClass}>
            <label className="relative block min-w-0">
              <span className="text-sm font-semibold text-text-secondary">멤버 선택</span>
              <div className="relative mt-2">
                <input
                  aria-label="멤버 검색 및 선택"
                  className="h-10 w-full rounded-md border border-border-subtle bg-surface px-3 pr-9 text-xs outline-none transition placeholder:text-text-muted hover:bg-surface-muted focus:border-accent"
                  onChange={(event) => {
                    setMemberSearchQuery(event.target.value);
                    setOpen(true);
                  }}
                  onClick={() => setOpen(true)}
                  onFocus={() => setOpen(true)}
                  placeholder={selectedLabel}
                  type="search"
                  value={memberSearchQuery}
                />
                <ChevronDown
                  className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted transition ${open ? "rotate-180" : ""}`}
                  size={16}
                  aria-hidden
                />
              </div>

              {open ? (
                <div className="absolute left-0 right-0 top-full z-10 mt-1 overflow-hidden rounded-md border border-border-subtle bg-surface shadow-sm">
                  {members.length > 0 ? (
                    <>
                      {filteredMembers.length > 0 ? (
                        <div className="max-h-52 overflow-auto divide-y divide-border-subtle">
                          {filteredMembers.map((member) => (
                            <label className="flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-surface-muted" key={member.id}>
                              <input
                                checked={selectedMemberIds.includes(member.id)}
                                className="mt-1"
                                name="initialMemberIds"
                                onChange={() => toggleMember(member.id)}
                                type="checkbox"
                                value={member.id}
                              />
                              <UserAvatar image={member.image} name={member.name} size="sm" />
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-semibold">{member.name}</span>
                                <span className="block truncate text-xs text-text-muted">{member.email}</span>
                              </span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <p className="px-3 py-4 text-sm text-text-secondary">검색 결과가 없습니다.</p>
                      )}
                    </>
                  ) : (
                    <p className="px-3 py-4 text-sm text-text-secondary">선택 가능한 가입 회원이 없습니다.</p>
                  )}
                </div>
              ) : null}

              {selectedMemberIds.map((memberId) => (
                <input key={`selected-member-${memberId}`} name="userIds" type="hidden" value={memberId} />
              ))}
            </label>

            <label className="block min-w-0 self-end">
              {(mode === "local" || mode === "manual-submit") ? (
                <button
                  className="mt-2 inline-flex h-10 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-muted"
                  type={shouldSubmitForm ? "submit" : "button"}
                  disabled={selectedMemberIds.length === 0 || isSubmitting}
                  onClick={shouldSubmitForm ? undefined : () => void submitMembers()}
                  aria-label="멤버 추가"
                >
                  <UserPlus size={14} aria-hidden />
                  <span className={addButtonLabelClass}>멤버 추가</span>
                </button>
              ) : null}
            </label>
          </div>

          {isFull ? (
            <div className="space-y-4">
              <div className="border-t border-border-subtle" />
              <section>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-text-secondary">
                    현재 멤버 <span className="ml-1 text-xs font-normal text-text-muted">현재 {editorMembers.length}명</span>
                  </p>
                  {editorMembers.length > 0 ? (
                    <button
                      className="font-medium text-text-muted underline underline-offset-2 hover:text-text-secondary"
                      onClick={clearEditorMembers}
                      style={{ fontSize: "10px" }}
                      type="button"
                      aria-label="현재 멤버를 프로젝트에서 제외"
                      title="현재 멤버를 프로젝트에서 제외"
                    >
                      전체 삭제
                    </button>
                  ) : null}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {sortedEditorMembers.length > 0 ? (
                    <div className={`flex flex-wrap gap-1.5 pr-1 ${showAllEditors ? "" : "max-h-40 overflow-y-auto"}`}>
                      {sortedEditorMembers
                        .slice(0, showAllEditors ? sortedEditorMembers.length : MAX_VISIBLE_MEMBERS)
                        .map((member) => (
                          <ProjectMemberChip
                            ariaLabel={`${member.name} 프로젝트에서 제외`}
                            image={member.image}
                            key={`editor-${member.id}`}
                            name={member.name}
                            removeButton={
                              <button
                                className="inline-flex h-4 w-4 items-center justify-center rounded border border-[var(--badge-blue-border)] bg-surface text-[var(--badge-blue-text)] hover:bg-[var(--badge-blue-bg)]"
                                onClick={() => removeMember(member.id)}
                                type="button"
                                aria-label={`${member.name} 프로젝트에서 제외`}
                                title={`${member.name} 프로젝트에서 제외`}
                              >
                                <X size={12} aria-hidden />
                              </button>
                            }
                          />
                        ))}
                      {!showAllEditors && sortedEditorMembers.length > MAX_VISIBLE_MEMBERS ? (
                        <button
                          className="inline-flex h-7 items-center rounded-md border border-[var(--badge-blue-border)] bg-[var(--badge-blue-bg)] px-2 text-xs font-semibold text-[var(--badge-blue-text)]"
                          onClick={() => setShowAllEditors(true)}
                          type="button"
                        >
                          +{sortedEditorMembers.length - MAX_VISIBLE_MEMBERS}명 더보기
                        </button>
                      ) : null}
                      {showAllEditors && sortedEditorMembers.length > MAX_VISIBLE_MEMBERS ? (
                        <button
                          className="inline-flex h-7 items-center rounded-md border border-[var(--badge-blue-border)] bg-[var(--badge-blue-bg)] px-2 text-xs font-semibold text-[var(--badge-blue-text)]"
                          onClick={() => setShowAllEditors(false)}
                          type="button"
                        >
                          접기
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-xs text-text-muted">현재 멤버가 없습니다.</p>
                  )}
                </div>
              </section>

            </div>
          ) : null}
        </div>
      </div>

      {isFull ? (
        <>
          {sortedEditorMembers.map((member) => (
            <input key={`hidden-editor-${member.id}`} name="initialEditorMemberIds" type="hidden" value={member.id} />
          ))}
        </>
      ) : null}
    </div>
  );
}

function compareSelectableMembers(firstMember: SelectableMember, secondMember: SelectableMember) {
  const firstMemberSortName = getSelectableMemberSortName(firstMember);
  const secondMemberSortName = getSelectableMemberSortName(secondMember);
  const firstMemberSortGroup = getSelectableMemberSortGroup(firstMemberSortName);
  const secondMemberSortGroup = getSelectableMemberSortGroup(secondMemberSortName);

  if (firstMemberSortGroup !== secondMemberSortGroup) {
    return firstMemberSortGroup - secondMemberSortGroup;
  }

  return firstMemberSortName.localeCompare(secondMemberSortName, "en");
}

function compareAddedMembers(firstMember: AddedMember, secondMember: AddedMember) {
  const firstMemberSortName = getAddedMemberSortName(firstMember);
  const secondMemberSortName = getAddedMemberSortName(secondMember);
  const firstMemberSortGroup = getSelectableMemberSortGroup(firstMemberSortName);
  const secondMemberSortGroup = getSelectableMemberSortGroup(secondMemberSortName);

  if (firstMemberSortGroup !== secondMemberSortGroup) {
    return firstMemberSortGroup - secondMemberSortGroup;
  }

  return firstMemberSortName.localeCompare(secondMemberSortName, "en");
}

function getAddedMemberSortName(member: AddedMember) {
  return (member.name || member.email || "").toLowerCase();
}

function getSelectableMemberSortName(member: SelectableMember) {
  return (member.name || member.email || "").toLowerCase();
}

function getSelectableMemberSortGroup(sortName: string) {
  return /^[a-z0-9]/i.test(sortName) ? 0 : 1;
}
