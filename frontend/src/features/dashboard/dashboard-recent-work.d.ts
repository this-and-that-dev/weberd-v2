export type DashboardRecentWorkProject = {
  id: string;
  name: string;
  latestChangeSummary: string | null;
  updatedAt: string;
  updatedAtTime: number;
  folders: {
    id: string;
    name: string;
    updatedAt: string;
    updatedAtTime: number;
    updatedById: string | null;
    diagrams: {
      id: string;
      name: string;
      updatedAt: string;
      updatedAtTime: number;
      updatedById: string | null;
    }[];
  }[];
};

export type DashboardRecentWork = {
  projectId: string;
  projectName: string;
  folderId: string | null;
  folderName: string | null;
  diagramName: string | null;
  latestChangeSummary: string | null;
  updatedAt: string;
  updatedAtTime: number;
  href: string;
};

export function getRecentDashboardWork(
  projects: DashboardRecentWorkProject[],
  recentProjectIds: string[],
  userId: string,
): DashboardRecentWork | null;

export function getLastRecentProjectId(recentProjectIds: string[]): string | null;
