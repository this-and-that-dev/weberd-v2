export const projectSidebarCollapsedStorageKey = "weberd.projectSidebarCollapsed";
export const projectSidebarCollapsedEventName = "weberd:project-sidebar-collapsed";
export const projectWorkspaceFullscreenEventName = "weberd:project-workspace-fullscreen";

let projectWorkspaceFullscreen = false;

export function getProjectWorkspaceGridColumns(isSidebarCollapsed) {
  if (!isSidebarCollapsed) {
    // CSS grid-template-columns 트랜지션이 모든 브라우저에서 부드럽게 보간되도록 고정 픽셀 폭을 사용한다.
    return "260px minmax(0, 1fr)";
  }

  return "88px minmax(0, 1fr)";
}

export function getProjectSidebarToggleLabel(isSidebarCollapsed) {
  return isSidebarCollapsed ? "업무 폴더 패널 펼치기" : "업무 폴더 패널 접기";
}

export function readProjectSidebarCollapsed() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.localStorage.getItem(projectSidebarCollapsedStorageKey) === "true";
}

export function writeProjectSidebarCollapsed(isSidebarCollapsed) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(projectSidebarCollapsedStorageKey, String(isSidebarCollapsed));
  window.dispatchEvent(new CustomEvent(projectSidebarCollapsedEventName, {
    detail: {
      isSidebarCollapsed,
    },
  }));
}

export function readProjectWorkspaceFullscreen() {
  return projectWorkspaceFullscreen;
}

export function writeProjectWorkspaceFullscreen(isWorkspaceFullscreen) {
  if (typeof window === "undefined") {
    projectWorkspaceFullscreen = isWorkspaceFullscreen;
    return;
  }

  projectWorkspaceFullscreen = isWorkspaceFullscreen;
  window.dispatchEvent(new CustomEvent(projectWorkspaceFullscreenEventName, {
    detail: {
      isWorkspaceFullscreen,
    },
  }));
}

export function toggleProjectWorkspaceFullscreen() {
  writeProjectWorkspaceFullscreen(!readProjectWorkspaceFullscreen());
}
