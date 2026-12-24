import { TableManagementSample } from "@/features/table-management/table-management-sample";
import { getTableManagementSampleData } from "@/features/table-management/table-management-sample-data";
import {
  createColumnsAction,
  deleteConstraintAction,
  saveColumnGridAction,
  saveConstraintAction,
  updateTableAction,
} from "@/server/actions/platform";

export const dynamic = "force-dynamic";

type SampleTableManagementPageProps = {
  searchParams: Promise<{
    adding?: string;
    error?: string;
    folderId?: string;
    projectId?: string;
    tableId?: string;
    tab?: string;
  }>;
};

export default async function SampleTableManagementPage({
  searchParams,
}: SampleTableManagementPageProps) {
  const query = await searchParams;
  const { folderName, tables } = await getTableManagementSampleData(query);

  return (
    <TableManagementSample
      createColumnsAction={createColumnsAction}
      deleteConstraintAction={deleteConstraintAction}
      errorMessage={query.error}
      folderName={folderName}
      initialAddingColumn={query.adding === "1"}
      initialSelectedTableId={query.tableId}
      initialTab={query.tab === "columns" ? "columns" : query.tab === "constraints" ? "constraints" : "table"}
      saveColumnGridAction={saveColumnGridAction}
      saveConstraintAction={saveConstraintAction}
      tables={tables}
      updateTableAction={updateTableAction}
    />
  );
}
