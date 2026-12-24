import { type ReactNode } from "react";
import { X } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";

type ProjectMemberChipProps = {
  ariaLabel: string;
  image?: string | null;
  name: string;
  removeButton?: ReactNode;
};

export function ProjectMemberChip({ name, image, ariaLabel, removeButton }: ProjectMemberChipProps) {
  return (
    <div className="inline-flex min-w-0 max-w-full items-center justify-between gap-2 rounded-md border border-[var(--badge-blue-border)] bg-[var(--badge-blue-bg)] py-1 pl-1 pr-2 text-xs">
      <UserAvatar image={image} name={name} size="xs" />
      <span className="min-w-0 max-w-52 truncate font-semibold text-[var(--badge-blue-text)]">{name}</span>
      {removeButton ?? (
        <button
          aria-label={ariaLabel}
          className="inline-flex h-4 w-4 items-center justify-center rounded border border-[var(--badge-blue-border)] bg-surface text-[var(--badge-blue-text)] hover:bg-[var(--badge-blue-bg)]"
          type="button"
          title={ariaLabel}
        >
          <X size={12} aria-hidden />
        </button>
      )}
    </div>
  );
}
