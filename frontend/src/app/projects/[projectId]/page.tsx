import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import {
  arrangeDiagramAction,
  createColumnsAction,
  createRelationshipAction,
  createFolderAction,
  createTableAction,
  createTextNoteAction,
  duplicateTableAction,
  deleteConstraintAction,
  deleteFolderAction,
  deleteRelationshipAction,
  deleteTableAction,
  deleteTextNoteAction,
  saveConstraintAction,
  saveColumnGridAction,
  updateFolderAction,
  updateRelationshipRouteAction,
  updateTableAction,
  updateTablePositionAction,
  updateTablePositionsAction,
  updateTextNoteAction,
} from "@/server/actions/platform";
import { requireUser } from "@/server/auth/session";
import { getProjectDetailPageData } from "@/server/projects/detail-page-data";
import { canManageProject, PermissionError } from "@/server/projects/permissions";
import { ProjectHeader } from "@/features/projects/project-header";
import { ProjectShareButton } from "@/features/projects/project-share-button";
import { ProjectWorkspaceClient } from "@/features/projects/project-workspace-client";

type ProjectPageProps = {
  params: Promise<{
    projectId: string;
  }>;
  searchParams: Promise<{
    error?: string;
    folderId?: string;
    search?: string;
    tableId?: string;
    columnId?: string;
    relationshipId?: string;
    tab?: string;
    adding?: string;
  }>;
};

export default async function ProjectPage({ params, searchParams }: ProjectPageProps) {
  const [{ projectId }, query] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/projects/${projectId}`);
  let pageData: Awaited<ReturnType<typeof getProjectDetailPageData>>;

  try {
    pageData = await getProjectDetailPageData({
      projectId,
      query,
      userId: user.id,
    });
  } catch (error) {
    if (!(error instanceof PermissionError)) {
      throw error;
    }

    return (
      <AppShell user={user}>
        <main className="min-h-[calc(100dvh-3.5rem)] bg-background px-4 py-16">
          <div className="mx-auto max-w-lg rounded-md border border-border-subtle bg-surface p-6">
            <h1 className="text-lg font-bold">프로젝트에 접근할 수 없습니다.</h1>
            <p className="mt-2 text-sm text-text-secondary">
              현재 로그인한 계정은 이 프로젝트의 멤버가 아니거나 접근 권한이 없습니다.
            </p>
            <Link className="mt-4 inline-flex h-9 items-center rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700" href="/">
              대시보드로 돌아가기
            </Link>
          </div>
        </main>
      </AppShell>
    );
  }

  const {
    canEdit,
    constraintNamingRules,
    folders,
    latestUpdatedAtText,
    project,
    projectOptions,
    role,
    searchKeyword,
    share,
  } = pageData;
  const workspaceStateKey = [
    project.id,
    folders.length,
  ].join(":");
  const initialFeedbackFolder = folders.find((folder) => folder.id === query.folderId) ?? folders[0] ?? null;
  const initialFeedbackContext = {
    diagramId: initialFeedbackFolder?.diagrams[0]?.id ?? null,
    folderId: initialFeedbackFolder?.id ?? null,
    projectId: project.id,
    tableId: query.tableId ?? null,
  };
  const projectHeader = (
    <ProjectHeader
      latestUpdatedAtText={latestUpdatedAtText}
      project={{
        id: project.id,
        name: project.name,
        dbmsType: project.dbmsType,
      }}
      projects={projectOptions}
      role={role}
      searchKeyword={searchKeyword}
    />
  );

  return (
    <AppShell
      changeHistory={
        canEdit
          ? {
              projectId: project.id,
            }
          : undefined
      }
      contentWidth="full"
      feedbackContext={initialFeedbackContext}
      project={{
        description: project.description,
        name: project.name,
      }}
      presence={{ projectId: project.id, apiPath: `/api/projects/${project.id}/presence` }}
      projectAction={canManageProject(role) ? (
        <ProjectShareButton
          currentMembers={share.currentMembers}
          projectId={project.id}
          projectName={project.name}
          returnTo={share.returnTo}
          role={role}
          shareSettings={share.shareSettings}
        />
      ) : undefined}
      projectHeader={projectHeader}
      user={user}
    >
      <main className="min-h-0 overflow-auto p-2" style={{ height: "calc(100dvh - 3.5rem)" }}>
        <ProjectWorkspaceClient
          key={workspaceStateKey}
          arrangeDiagramAction={arrangeDiagramAction}
          canEdit={canEdit}
          constraintNamingRules={constraintNamingRules}
          createColumnsAction={createColumnsAction}
          dateSnapshot={new Date().toISOString()}
          createFolderAction={createFolderAction}
          createRelationshipAction={createRelationshipAction}
          createTableAction={createTableAction}
          createTextNoteAction={createTextNoteAction}
          ddlDataApiPath={`/api/projects/${project.id}/folders`}
          duplicateTableAction={duplicateTableAction}
          deleteConstraintAction={deleteConstraintAction}
          deleteFolderAction={deleteFolderAction}
          deleteRelationshipAction={deleteRelationshipAction}
          deleteTableAction={deleteTableAction}
          deleteTextNoteAction={deleteTextNoteAction}
          errorMessage={query.error}
          folders={folders}
          presenceApiPath={`/api/projects/${project.id}/presence`}
          initialQuery={{
            adding: query.adding,
            columnId: query.columnId,
            folderId: query.folderId,
            relationshipId: query.relationshipId,
            search: query.search,
            tab: query.tab,
            tableId: query.tableId,
          }}
          projectDbmsType={project.dbmsType}
          projectId={project.id}
          saveColumnGridAction={saveColumnGridAction}
          saveConstraintAction={saveConstraintAction}
          searchApiPath={`/api/projects/${project.id}/search`}
          tableDetailApiPath={`/api/projects/${project.id}/tables`}
          updateFolderAction={updateFolderAction}
          updateRelationshipRouteAction={updateRelationshipRouteAction}
          updateTableAction={updateTableAction}
          updateTablePositionAction={updateTablePositionAction}
          updateTablePositionsAction={updateTablePositionsAction}
          updateTextNoteAction={updateTextNoteAction}
        />
      </main>
    </AppShell>
  );
}
