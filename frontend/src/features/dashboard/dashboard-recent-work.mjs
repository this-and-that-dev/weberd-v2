function getProjectLatestWork(project, userId) {
  const folderWorks = project.folders.flatMap((folder) => {
    const latestDiagram = folder.diagrams[0];
    const works = [];

    if (folder.updatedById === userId) {
      works.push({
        projectId: project.id,
        projectName: project.name,
        folderId: folder.id,
        folderName: folder.name,
        diagramName: null,
        latestChangeSummary: project.latestChangeSummary ?? null,
        updatedAt: folder.updatedAt,
        updatedAtTime: folder.updatedAtTime,
        href: `/projects/${project.id}/folders/${folder.id}`,
      });
    }

    if (latestDiagram && latestDiagram.updatedById === userId) {
      works.push({
        projectId: project.id,
        projectName: project.name,
        folderId: folder.id,
        folderName: folder.name,
        diagramName: latestDiagram.name,
        latestChangeSummary: project.latestChangeSummary ?? null,
        updatedAt: latestDiagram.updatedAt,
        updatedAtTime: latestDiagram.updatedAtTime,
        href: `/projects/${project.id}/folders/${folder.id}`,
      });
    }

    return works;
  });

  if (folderWorks.length === 0) {
    return null;
  }

  return folderWorks.sort((leftWork, rightWork) => rightWork.updatedAtTime - leftWork.updatedAtTime)[0];
}

export function getRecentDashboardWork(projects, recentProjectIds, userId) {
  if (projects.length === 0) {
    return null;
  }

  const recentProject = recentProjectIds.map((projectId) => projects.find((project) => project.id === projectId)).find(Boolean);

  if (recentProject) {
    const recentProjectWork = getProjectLatestWork(recentProject, userId);

    if (recentProjectWork) {
      return recentProjectWork;
    }
  }

  return projects
    .map((project) => getProjectLatestWork(project, userId))
    .filter(Boolean)
    .sort((leftWork, rightWork) => rightWork.updatedAtTime - leftWork.updatedAtTime)[0] ?? null;
}

export function getLastRecentProjectId(recentProjectIds) {
  return recentProjectIds[0] ?? null;
}
