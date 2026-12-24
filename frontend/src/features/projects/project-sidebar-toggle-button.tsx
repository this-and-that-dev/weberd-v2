"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useSyncExternalStore } from "react";
import {
  getProjectSidebarToggleLabel,
  projectSidebarCollapsedEventName,
  readProjectSidebarCollapsed,
  writeProjectSidebarCollapsed,
} from "@/features/projects/project-sidebar-collapse.mjs";

type ProjectSidebarToggleButtonProps = {
  className?: string;
  showIcon?: boolean;
};

export function ProjectSidebarToggleButton({ className, showIcon = true }: ProjectSidebarToggleButtonProps) {
  const isSidebarCollapsed = useSyncExternalStore(
    subscribeProjectSidebarCollapsed,
    readProjectSidebarCollapsed,
    () => false,
  );

  const toggleLabel = getProjectSidebarToggleLabel(isSidebarCollapsed);

  return (
    <button
      aria-label={toggleLabel}
      className={
        className ??
        "inline-flex size-[34px] shrink-0 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary transition hover:bg-surface-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
      }
      data-collapsed={isSidebarCollapsed}
      title={toggleLabel}
      type="button"
      onClick={() => writeProjectSidebarCollapsed(!isSidebarCollapsed)}
    >
      {showIcon ? (
        isSidebarCollapsed ? <PanelLeftOpen size={17} aria-hidden /> : <PanelLeftClose size={17} aria-hidden />
      ) : null}
    </button>
  );
}

function subscribeProjectSidebarCollapsed(onStoreChange: () => void) {
  window.addEventListener(projectSidebarCollapsedEventName, onStoreChange);
  window.addEventListener("storage", onStoreChange);

  return () => {
    window.removeEventListener(projectSidebarCollapsedEventName, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}
