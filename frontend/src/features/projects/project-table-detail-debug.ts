"use client";

type ProjectTableDetailDebugMode = "console" | "off";

const tableDetailDebugStorageKey = "weberd:debug-table-detail";

function getProjectTableDetailDebugMode(): ProjectTableDetailDebugMode {
  if (typeof window === "undefined") {
    return "off";
  }

  const params = new URLSearchParams(window.location.search);
  const queryMode = params.get("debugTableDetail");

  if (queryMode) {
    if (queryMode === "0" || queryMode === "false" || queryMode === "off") {
      window.localStorage.removeItem(tableDetailDebugStorageKey);
      return "off";
    }

    window.localStorage.setItem(tableDetailDebugStorageKey, "console");

    return "console";
  }

  const storedMode = window.localStorage.getItem(tableDetailDebugStorageKey);

  return storedMode === "console" ? storedMode : "off";
}

export function logProjectTableDetailDebug(step: string, payload?: Record<string, unknown>) {
  const mode = getProjectTableDetailDebugMode();

  if (mode === "off") {
    return;
  }

  const label = `[weberd:table-detail] ${step}`;
  console.info(label, payload ?? "");
}
