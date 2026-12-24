import Link from "next/link";
import type { DbmsType, ProjectRole } from "@prisma/client";

import { House } from "lucide-react";
import { ProjectSwitcher } from "@/features/projects/project-switcher";

type ProjectHeaderOption = {
  dbmsType?: DbmsType;
  id: string;
  name: string;
  role?: ProjectRole;
};

type ProjectHeaderProps = {
  isProjectSelectionEnabled?: boolean;
  latestUpdatedAtText: string;
  project: {
    id: string;
    name: string;
    dbmsType: DbmsType;
  };
  projects: ProjectHeaderOption[];
  role: ProjectRole;
  roleLabel?: string;
  searchKeyword: string;
  showHomeButton?: boolean;
};

export function ProjectHeader({
  isProjectSelectionEnabled = true,
  latestUpdatedAtText,
  project,
  projects,
  role,
  roleLabel,
  searchKeyword,
  showHomeButton = true,
}: ProjectHeaderProps) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
      {showHomeButton ? (
        <Link
          aria-label="대시보드로"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border-0 text-text-secondary hover:bg-surface-muted hover:text-text-primary"
          href="/"
        >
          <House size={18} aria-hidden />
          <span className="sr-only">대시보드로</span>
        </Link>
      ) : null}
      <ProjectSwitcher
        isSelectionEnabled={isProjectSelectionEnabled}
        latestUpdatedAtText={latestUpdatedAtText}
        options={projects}
        preserveSearchKeyword={searchKeyword}
        role={role}
        roleLabel={roleLabel}
        selectedProjectId={project.id}
        variant="compact"
      />
      <div id="project-mobile-workspace-dock" className="contents lg:hidden" />
    </div>
  );
}
