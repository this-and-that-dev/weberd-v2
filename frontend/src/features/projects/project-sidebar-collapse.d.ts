export const projectSidebarCollapsedEventName: string;
export const projectSidebarCollapsedStorageKey: string;
export const projectWorkspaceFullscreenEventName: string;

export function getProjectWorkspaceGridColumns(isSidebarCollapsed: boolean): string;

export function getProjectSidebarToggleLabel(isSidebarCollapsed: boolean): string;

export function readProjectSidebarCollapsed(): boolean;

export function readProjectWorkspaceFullscreen(): boolean;

export function toggleProjectWorkspaceFullscreen(): void;

export function writeProjectSidebarCollapsed(isSidebarCollapsed: boolean): void;

export function writeProjectWorkspaceFullscreen(isWorkspaceFullscreen: boolean): void;
