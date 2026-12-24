import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { SharedProjectVisitRecorder } from "@/features/dashboard/shared-project-visit-recorder";
import { getSharedProjectDetailPageData } from "@/server/projects/detail-page-data";
import { ProjectHeader } from "@/features/projects/project-header";
import { ProjectWorkspaceClient } from "@/features/projects/project-workspace-client";
import { getCurrentSession } from "@/server/auth/session";
import { canEditProjectData, getProjectMembership } from "@/server/projects/permissions";

type SharedProjectPageProps = {
  params: Promise<{
    shareToken: string;
  }>;
  searchParams: Promise<{
    folderId?: string;
    search?: string;
    tableId?: string;
    columnId?: string;
    relationshipId?: string;
    tab?: string;
  }>;
};

async function unavailableSharedProjectMutationAction(): Promise<never> {
  "use server";

  throw new Error("공유 링크 사용자는 프로젝트를 수정할 수 없습니다.");
}

export default async function SharedProjectPage({ params, searchParams }: SharedProjectPageProps) {
  const [{ shareToken }, query] = await Promise.all([params, searchParams]);
  const pageData = await getSharedProjectDetailPageData({
    query,
    shareToken,
  });

  if (!pageData) {
    return (
      <main className="min-h-dvh bg-background px-4 py-16">
        <div className="mx-auto max-w-lg rounded-md border border-border-subtle bg-surface p-6">
          <h1 className="text-lg font-bold">공유 링크에 접근할 수 없습니다.</h1>
          <p className="mt-2 text-sm text-text-secondary">
            공유 링크가 비활성화되었거나 유효하지 않습니다.
          </p>
        </div>
      </main>
    );
  }

  const { constraintNamingRules, folders, latestUpdatedAtText, project } = pageData;
  const session = await getCurrentSession();

  if (session?.user?.id) {
    const membership = await getProjectMembership(project.id, session.user.id);

    if (membership && canEditProjectData(membership.role)) {
      redirect(buildSharedProjectMemberRedirectPath(project.id, query));
    }
  }

  const projectHeader = (
    <ProjectHeader
      isProjectSelectionEnabled={false}
      latestUpdatedAtText={latestUpdatedAtText}
      project={{
        id: project.id,
        name: project.name,
        dbmsType: project.dbmsType,
      }}
      projects={[
        {
          dbmsType: project.dbmsType,
          id: project.id,
          name: project.name,
          role: "EDITOR",
        },
      ]}
      role="EDITOR"
      roleLabel="읽기 전용"
      searchKeyword={query.search ?? ""}
      showHomeButton={false}
    />
  );
  const initialFeedbackFolder = folders.find((folder) => folder.id === query.folderId) ?? folders[0] ?? null;
  const initialFeedbackContext = {
    diagramId: initialFeedbackFolder?.diagrams[0]?.id ?? null,
    folderId: initialFeedbackFolder?.id ?? null,
    projectId: project.id,
    tableId: query.tableId ?? null,
  };

  return (
    <AppShell
      contentWidth="full"
      feedbackContext={initialFeedbackContext}
      project={{
        description: "공유 링크 뷰어",
        name: project.name,
      }}
      projectHeader={projectHeader}
      presence={{ projectId: project.id, apiPath: `/api/share/${shareToken}/presence` }}
      showUserMenu={false}
    >
      <SharedProjectVisitRecorder
        dbmsType={project.dbmsType}
        name={project.name}
        projectId={project.id}
        shareToken={shareToken}
      />

      <main className="min-h-0 overflow-auto p-2" style={{ height: "calc(100dvh - 3.5rem)" }}>
        <ProjectWorkspaceClient
          arrangeDiagramAction={unavailableSharedProjectMutationAction}
          canEdit={false}
          canResizeTables={true}
          constraintNamingRules={constraintNamingRules}
          createColumnsAction={unavailableSharedProjectMutationAction}
          dateSnapshot={new Date().toISOString()}
          createFolderAction={unavailableSharedProjectMutationAction}
          createRelationshipAction={unavailableSharedProjectMutationAction}
          createTableAction={unavailableSharedProjectMutationAction}
          createTextNoteAction={unavailableSharedProjectMutationAction}
          duplicateTableAction={unavailableSharedProjectMutationAction}
          deleteConstraintAction={unavailableSharedProjectMutationAction}
          deleteFolderAction={unavailableSharedProjectMutationAction}
          deleteRelationshipAction={unavailableSharedProjectMutationAction}
          deleteTableAction={unavailableSharedProjectMutationAction}
          deleteTextNoteAction={unavailableSharedProjectMutationAction}
          enableDdlExport={false}
          erdApiPath={`/api/share/${shareToken}/folders`}
          folders={folders}
          presenceApiPath={`/api/share/${shareToken}/presence`}
          initialQuery={{
            columnId: query.columnId,
            folderId: query.folderId,
            relationshipId: query.relationshipId,
            search: query.search,
            tab: query.tab,
            tableId: query.tableId,
          }}
          projectDbmsType={project.dbmsType}
          projectId={project.id}
          saveColumnGridAction={unavailableSharedProjectMutationAction}
          saveConstraintAction={unavailableSharedProjectMutationAction}
          searchApiPath={`/api/share/${shareToken}/search`}
          selectionBasePath={`/share/${shareToken}`}
          tableDetailApiPath={`/api/share/${shareToken}/tables`}
          updateFolderAction={unavailableSharedProjectMutationAction}
          updateRelationshipRouteAction={unavailableSharedProjectMutationAction}
          updateTableAction={unavailableSharedProjectMutationAction}
          updateTablePositionAction={unavailableSharedProjectMutationAction}
          updateTablePositionsAction={unavailableSharedProjectMutationAction}
          updateTextNoteAction={unavailableSharedProjectMutationAction}
        />
      </main>
    </AppShell>
  );
}

function buildSharedProjectMemberRedirectPath(
  projectId: string,
  query: Awaited<SharedProjectPageProps["searchParams"]>,
) {
  const params = new URLSearchParams();

  if (query.folderId) {
    params.set("folderId", query.folderId);
  }

  if (query.tableId) {
    params.set("tableId", query.tableId);
  }

  if (query.columnId) {
    params.set("columnId", query.columnId);
  }

  if (query.relationshipId) {
    params.set("relationshipId", query.relationshipId);
  }

  if (query.tab) {
    params.set("tab", query.tab);
  }

  if (query.search) {
    params.set("search", query.search);
  }

  return `/projects/${projectId}${params.toString() ? `?${params.toString()}` : ""}`;
}
