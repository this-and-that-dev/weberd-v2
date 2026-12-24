export type DashboardDesignHealthProjectInput = {
  id: string;
  name: string;
  folders: {
    id: string;
    name: string;
    diagrams: {
      id: string;
      tables: {
        id: string;
        name: string;
        displayName: string | null;
        description: string | null;
        columns: {
          id: string;
          name: string;
          displayName?: string | null;
          description: string | null;
          isPrimaryKey: boolean;
        }[];
        foreignKeys: { id: string }[];
        references: { id: string }[];
      }[];
    }[];
  }[];
};

export type DashboardDesignHealthCategory = {
  key: string;
  label: string;
  description: string;
  count: number;
  items: string[];
  hiddenItemCount: number;
};

export type DashboardDesignHealthProject = {
  projectId: string;
  projectName: string;
  issueCount: number;
  summary: {
    missingPrimaryKeyTables: number;
    emptyTables: number;
    isolatedTables: number;
    missingDescriptions: number;
  };
  categories: DashboardDesignHealthCategory[];
  hiddenCategoryCount: number;
};

export type DashboardDesignHealth = {
  totalIssueCount: number;
  summary: {
    missingPrimaryKeyTables: number;
    emptyTables: number;
    isolatedTables: number;
    missingDescriptions: number;
  };
  projects: DashboardDesignHealthProject[];
};

export function buildDashboardDesignHealth(
  projects: DashboardDesignHealthProjectInput[],
): DashboardDesignHealth;
